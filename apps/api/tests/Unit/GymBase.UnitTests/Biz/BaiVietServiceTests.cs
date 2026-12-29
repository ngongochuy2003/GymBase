using System.Text.Encodings.Web;
using System.Text.Json;
using GymBase.Base.Exceptions;
using GymBase.Base.Paging;
using GymBase.BLBiz.BaiViet;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.TepTin;
using GymBase.TestDoubles;

namespace GymBase.UnitTests.Biz;

/// <summary>Ghi lại các lần gắn tệp để test kiểm; có thể ép lỗi như khi tệp không hợp lệ.</summary>
internal sealed class FakeFileLienKet : IFileLienKet
{
    public Task<IReadOnlyList<Guid>> BLLayTepAsync(DoiTuongTep doiTuong, string mucDich, CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyList<Guid>>([]);

    public List<(Guid NguoiDungId, IReadOnlyCollection<Guid> FileIds, string LoaiDoiTuong, Guid DoiTuongId, IReadOnlyCollection<string> MucDich)> Calls { get; } = [];

    public Exception? Throw { get; set; }

    /// <summary>Chạy trong lúc gắn tệp, để giả lập thay đổi xảy ra giữa chừng giao dịch.</summary>
    public Action? KhiGan { get; set; }

    public Task BLGanAsync(
        Guid nguoiDungId, IReadOnlyCollection<Guid> fileIds, string loaiDoiTuong, Guid doiTuongId,
        IReadOnlyCollection<string> mucDichChoPhep, CancellationToken ct = default)
    {
        if (Throw != null) throw Throw;
        KhiGan?.Invoke();
        Calls.Add((nguoiDungId, fileIds, loaiDoiTuong, doiTuongId, mucDichChoPhep));
        return Task.CompletedTask;
    }

    public Task BLGanLaiAsync(
        Guid nguoiDungId, IReadOnlyCollection<Guid> fileIds, string loaiDoiTuong, Guid doiTuongId,
        IReadOnlyCollection<string> mucDichChoPhep, DoiTuongTep nguon, CancellationToken ct = default) =>
        BLGanAsync(nguoiDungId, fileIds, loaiDoiTuong, doiTuongId, mucDichChoPhep, ct);

    public Task BLGoAsync(
        DoiTuongTep doiTuong, string mucDich, IReadOnlyCollection<Guid> giuLaiIds, CancellationToken ct = default) =>
        Task.CompletedTask;

    public Task<IReadOnlyDictionary<Guid, Guid>> BLSaoChepAsync(
        Guid nguoiDungId, DoiTuongTep nguon, IReadOnlyCollection<Guid> fileIds, CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyDictionary<Guid, Guid>>(new Dictionary<Guid, Guid>());

    public Task BLGoTepAsync(DoiTuongTep doiTuong, IReadOnlyCollection<Guid> fileIds, CancellationToken ct = default) =>
        Task.CompletedTask;
}

internal sealed class FakeFileUrlProvider : IFileUrlProvider
{
    public Dictionary<Guid, FileUrlDto> Urls { get; } = new();

    public Task<IReadOnlyDictionary<Guid, FileUrlDto>> BLLayUrlsAsync(
        Guid nguoiXemId, IReadOnlyCollection<Guid> fileIds, CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyDictionary<Guid, FileUrlDto>>(
            fileIds.Where(Urls.ContainsKey).ToDictionary(id => id, id => Urls[id]));
}

public sealed class BaiVietServiceTests
{
    private readonly FakeFileLienKet _fileLienKet = new();
    private readonly FakeFileUrlProvider _fileUrls = new();

    private static readonly Guid TestUserId = Guid.Parse("0193f0a0-0000-7000-8000-000000000002");
    private readonly InMemoryStore<bai_viet> _postStore = new();
    private readonly InMemoryStore<tuong_tac_bai_viet> _interactionStore = new();
    private readonly InMemoryBaiVietRepository _postRepository;
    private readonly InMemoryTuongTacBaiVietRepository _interactionRepository;

    public BaiVietServiceTests()
    {
        _postRepository = new InMemoryBaiVietRepository(_postStore);
        _interactionRepository = new InMemoryTuongTacBaiVietRepository(_interactionStore);
    }

    private BaiVietService CreateService(Guid? userId = null, string? userName = "pt.minh") => new(
        _postRepository,
        _interactionRepository,
        TimeProvider.System,
        new FakeCurrentUser(userName, userId ?? TestUserId),
        new BaiVietCreateValidator(),
        new BaiVietUpdateValidator(),
        new BinhLuanCreateValidator(),
        _fileLienKet,
        _fileUrls,
        new InMemoryBaoCaoViPhamRepository(new InMemoryStore<bao_cao_vi_pham>()));

    [Fact]
    public async Task Create_with_file_ids_links_files_to_the_new_post_and_returns_signed_urls()
    {
        var service = CreateService();
        var fileA = Guid.NewGuid();
        var fileB = Guid.NewGuid();
        _fileUrls.Urls[fileA] = new FileUrlDto(fileA, "https://minio.test/get/post/a.jpg?sig=1", DateTime.UtcNow, "image/jpeg");
        _fileUrls.Urls[fileB] = new FileUrlDto(fileB, "https://minio.test/get/post/b.mp4?sig=2", DateTime.UtcNow, "video/mp4");

        var created = await service.BLCreateAsync(
            new BaiVietCreateDto { noi_dung = "Buổi tập", file_ids = [fileA, fileB] },
            CancellationToken.None);

        var call = Assert.Single(_fileLienKet.Calls);
        Assert.Equal(TestUserId, call.NguoiDungId);
        Assert.Equal([fileA, fileB], call.FileIds);
        Assert.Equal("bai_viet", call.LoaiDoiTuong);
        Assert.Equal(created.Id, call.DoiTuongId);
        Assert.Equal(["post"], call.MucDich);
        Assert.NotNull(await _postRepository.DLGetByIdAsync(created.Id, CancellationToken.None));
    }

    [Fact]
    public async Task Create_with_only_file_ids_is_valid_and_is_typed_as_media_post()
    {
        var service = CreateService();

        var created = await service.BLCreateAsync(
            new BaiVietCreateDto { file_ids = [Guid.NewGuid()] }, CancellationToken.None);

        Assert.Equal("hinh_anh", created.loai_bai_viet);
    }

    [Fact]
    public async Task Create_when_linking_files_fails_does_not_create_the_post()
    {
        _fileLienKet.Throw = new ValidationFailedException("file_ids", "Tệp đính kèm không tồn tại hoặc không phải của bạn.");
        var service = CreateService();

        await Assert.ThrowsAsync<ValidationFailedException>(() => service.BLCreateAsync(
            new BaiVietCreateDto { noi_dung = "Có ảnh", file_ids = [Guid.NewGuid()] }, CancellationToken.None));

        Assert.Empty(_postStore.All());
    }

    [Fact]
    public async Task Feed_returns_signed_urls_for_uploaded_files_and_skips_files_the_viewer_may_not_see()
    {
        var service = CreateService();
        var visible = Guid.NewGuid();
        var hidden = Guid.NewGuid();
        var created = await service.BLCreateAsync(
            new BaiVietCreateDto { noi_dung = "Bài có hai tệp", file_ids = [visible, hidden] }, CancellationToken.None);
        _postRepository.AddUploadedFile(created.Id, visible, 1);
        _postRepository.AddUploadedFile(created.Id, hidden, 2);
        _fileUrls.Urls[visible] = new FileUrlDto(visible, "https://minio.test/get/post/a.mp4?sig=1", DateTime.UtcNow, "video/mp4");

        var detail = await service.BLGetByIdAsync(created.Id, CancellationToken.None);

        Assert.Equal(["https://minio.test/get/post/a.mp4?sig=1"], detail.hinh_anh_urls);
        // hinh_anh_meta cùng thứ tự với hinh_anh_urls: tệp không được xem không để lại dấu ở cả hai danh sách.
        var meta = Assert.Single(detail.hinh_anh_meta!);
        Assert.Equal(visible, meta.file_id);
    }

    [Fact]
    public async Task Feed_returns_file_id_and_blurhash_alongside_each_uploaded_image()
    {
        var service = CreateService();
        var image = Guid.NewGuid();
        var created = await service.BLCreateAsync(
            new BaiVietCreateDto { noi_dung = "Bài có ảnh", file_ids = [image] }, CancellationToken.None);
        _postRepository.AddUploadedFile(created.Id, image, 1);
        _fileUrls.Urls[image] = new FileUrlDto(image, "https://minio.test/get/post/a.jpg?sig=1", DateTime.UtcNow, "image/jpeg", "LEHV6nWB2yk8pyo0adR*.7kCMdnj");

        var detail = await service.BLGetByIdAsync(created.Id, CancellationToken.None);

        var meta = Assert.Single(detail.hinh_anh_meta!);
        Assert.Equal(image, meta.file_id);
        Assert.Equal("LEHV6nWB2yk8pyo0adR*.7kCMdnj", meta.blurhash);
    }

    [Theory]
    [InlineData("/api/v1/mob/files/abc/content")]
    [InlineData("file:///local/anh.jpg")]
    public async Task Create_rejects_non_http_media_urls(string url)
    {
        var service = CreateService();

        await Assert.ThrowsAsync<ValidationFailedException>(() => service.BLCreateAsync(
            new BaiVietCreateDto { noi_dung = "x", hinh_anh_urls = [url] }, CancellationToken.None));
    }

    [Fact]
    public async Task Create_rejects_more_than_ten_attachments_across_urls_and_file_ids()
    {
        var service = CreateService();

        await Assert.ThrowsAsync<ValidationFailedException>(() => service.BLCreateAsync(
            new BaiVietCreateDto
            {
                noi_dung = "x",
                hinh_anh_urls = Enumerable.Range(0, 6).Select(i => $"https://cdn.test/{i}.jpg").ToList(),
                file_ids = Enumerable.Range(0, 5).Select(_ => Guid.NewGuid()).ToList(),
            }, CancellationToken.None));
    }

    [Fact]
    public async Task Create_with_text_and_media_saves_post_and_returns_enriched_dto()
    {
        _postRepository.SeedProfile(new ho_so_nguoi_dung
        {
            tai_khoan_id = TestUserId,
            loai_nguoi_dung = LoaiNguoiDung.pt,
            ten_hien_thi = "Minh Khôi",
            ngay_tao = DateTime.UtcNow,
        });

        var service = CreateService();
        var created = await service.BLCreateAsync(
            new BaiVietCreateDto
            {
                noi_dung = "Buổi Push hôm nay.\nTập trung ngực – vai – tay sau, cảm giác rất ổn!",
                che_do_hien_thi = "public",
                chu_de = "workout",
                hinh_anh_urls = ["https://cdn.test/gymbase-push.jpg"],
            },
            CancellationToken.None);

        Assert.Equal("Minh Khôi", created.tac_gia.ten_hien_thi);
        Assert.Equal("hon_hop", created.loai_bai_viet);
        Assert.Equal("cong_khai", created.che_do_hien_thi);
        Assert.Equal("workout", created.chu_de);
        Assert.Single(created.hinh_anh_urls);
        Assert.Equal("https://cdn.test/gymbase-push.jpg", created.hinh_anh_urls[0]);
    }

    [Fact]
    public async Task Public_post_responses_never_expose_private_profile_fields()
    {
        // Tác giả có đủ thông tin riêng tư; bảng tin, chi tiết và bình luận chỉ được lộ id, tên hiển thị, ảnh.
        _postRepository.SeedProfile(new ho_so_nguoi_dung
        {
            tai_khoan_id = TestUserId,
            loai_nguoi_dung = LoaiNguoiDung.hoc_vien,
            ten_hien_thi = "Minh Khôi",
            ngay_sinh = new DateOnly(1998, 5, 20),
            gioi_tinh = GioiTinh.nam,
            trinh_do_tap_id = Guid.NewGuid(),
            ngay_tao = DateTime.UtcNow,
        });
        var service = CreateService();
        var post = await service.BLCreateAsync(new BaiVietCreateDto { noi_dung = "Hôm nay tập chân" }, CancellationToken.None);
        await service.BLAddCommentAsync(post.Id, new BinhLuanCreateDto { noi_dung = "Tập tốt" }, CancellationToken.None);

        var responses = new object[]
        {
            await service.BLGetFeedAsync("for-you", new PagingRequest(), CancellationToken.None),
            await service.BLGetByIdAsync(post.Id, CancellationToken.None),
            await service.BLGetCommentsAsync(post.Id, CancellationToken.None),
        };

        foreach (var response in responses)
        {
            var json = JsonSerializer.Serialize(
                response, new JsonSerializerOptions { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping });
            Assert.Contains("Minh Khôi", json);
            foreach (var truong in new[] { "ngay_sinh", "tuoi", "gioi_tinh", "1998", "trinh_do_tap" })
            {
                Assert.DoesNotContain(truong, json, StringComparison.OrdinalIgnoreCase);
            }
        }
    }

    private async Task<bai_viet> DangBaiAsync(TrangThaiBaiViet trangThai, CheDoHienThi cheDo = CheDoHienThi.cong_khai)
    {
        var baiViet = new bai_viet { tac_gia_id = TestUserId, noi_dung = "Bài thử", trang_thai = trangThai, che_do_hien_thi = cheDo };
        await _postRepository.DLInsertAsync(baiViet, CancellationToken.None);
        return baiViet;
    }

    private static BaiVietUpdateDto SuaThanh(TrangThaiBaiViet trangThai) =>
        new() { noi_dung = "Đã sửa", che_do_hien_thi = "cong_khai", trang_thai = trangThai.ToString() };

    [Fact]
    public async Task Nguoi_khac_khong_sua_va_xoa_duoc_bai_viet()
    {
        var baiViet = await DangBaiAsync(TrangThaiBaiViet.da_dang);
        var nguoiKhac = CreateService(Guid.NewGuid());

        await Assert.ThrowsAsync<ForbiddenException>(
            () => nguoiKhac.BLUpdateAsync(baiViet.Id, SuaThanh(TrangThaiBaiViet.da_dang), CancellationToken.None));
        await Assert.ThrowsAsync<ForbiddenException>(() => nguoiKhac.BLDeleteAsync(baiViet.Id, CancellationToken.None));

        Assert.Equal("Bài thử", _postStore.Find(baiViet.Id)!.noi_dung);
    }

    [Fact]
    public async Task Tac_gia_sua_va_xoa_duoc_bai_cua_minh()
    {
        var baiViet = await DangBaiAsync(TrangThaiBaiViet.da_dang);
        var tacGia = CreateService();

        var daSua = await tacGia.BLUpdateAsync(baiViet.Id, SuaThanh(TrangThaiBaiViet.nhap), CancellationToken.None);
        Assert.Equal("nhap", daSua.trang_thai);

        await tacGia.BLDeleteAsync(baiViet.Id, CancellationToken.None);
        Assert.Null(_postStore.Find(baiViet.Id));
    }

    [Fact]
    public async Task Tac_gia_khong_tu_mo_lai_duoc_bai_da_bi_an()
    {
        var baiViet = await DangBaiAsync(TrangThaiBaiViet.an);

        await CreateService().BLUpdateAsync(baiViet.Id, SuaThanh(TrangThaiBaiViet.da_dang), CancellationToken.None);

        Assert.Equal(TrangThaiBaiViet.an, _postStore.Find(baiViet.Id)!.trang_thai);
    }

    [Theory]
    [InlineData(TrangThaiBaiViet.an, CheDoHienThi.cong_khai)]
    [InlineData(TrangThaiBaiViet.nhap, CheDoHienThi.cong_khai)]
    [InlineData(TrangThaiBaiViet.da_dang, CheDoHienThi.rieng_tu)]
    public async Task Bai_khong_cong_khai_thi_nguoi_khac_khong_xem_va_khong_tuong_tac_duoc(TrangThaiBaiViet trangThai, CheDoHienThi cheDo)
    {
        var baiViet = await DangBaiAsync(trangThai, cheDo);
        var nguoiKhac = CreateService(Guid.NewGuid());

        await Assert.ThrowsAsync<NotFoundException>(() => nguoiKhac.BLGetByIdAsync(baiViet.Id, CancellationToken.None));
        await Assert.ThrowsAsync<NotFoundException>(() => nguoiKhac.BLToggleLikeAsync(baiViet.Id, CancellationToken.None));
        await Assert.ThrowsAsync<NotFoundException>(() => nguoiKhac.BLGetCommentsAsync(baiViet.Id, CancellationToken.None));
        await Assert.ThrowsAsync<NotFoundException>(() => nguoiKhac.BLAddCommentAsync(
            baiViet.Id, new BinhLuanCreateDto { noi_dung = "Chào" }, CancellationToken.None));
        Assert.Equal(baiViet.Id, (await CreateService().BLGetByIdAsync(baiViet.Id, CancellationToken.None)).Id);
    }

    [Fact]
    public async Task Create_without_content_or_media_throws_validation_exception()
    {
        var service = CreateService();

        await Assert.ThrowsAsync<ValidationFailedException>(() =>
            service.BLCreateAsync(
                new BaiVietCreateDto
                {
                    noi_dung = "   ",
                    hinh_anh_urls = [],
                },
                CancellationToken.None));
    }

    [Fact]
    public async Task ToggleLike_switches_like_state_and_updates_count()
    {
        var service = CreateService();
        var post = await service.BLCreateAsync(
            new BaiVietCreateDto { noi_dung = "Hôm nay tập chân" },
            CancellationToken.None);

        var firstToggle = await service.BLToggleLikeAsync(post.Id, CancellationToken.None);
        Assert.True(firstToggle.da_thich);
        Assert.Equal(1, firstToggle.so_luot_thich);

        var secondToggle = await service.BLToggleLikeAsync(post.Id, CancellationToken.None);
        Assert.False(secondToggle.da_thich);
        Assert.Equal(0, secondToggle.so_luot_thich);

        var thirdToggle = await service.BLToggleLikeAsync(post.Id, CancellationToken.None);
        Assert.True(thirdToggle.da_thich);
        Assert.Equal(1, thirdToggle.so_luot_thich);
    }

    [Fact]
    public async Task GetFeed_filters_by_workout_and_knowledge_tabs()
    {
        var service = CreateService();

        await service.BLCreateAsync(
            new BaiVietCreateDto
            {
                noi_dung = "Buổi Push hôm nay.",
                chu_de = "workout",
                hinh_anh_urls = ["https://cdn.test/gymbase-push.jpg"],
            },
            CancellationToken.None);

        await service.BLCreateAsync(
            new BaiVietCreateDto
            {
                noi_dung = "Meal prep đơn giản cho 1 ngày siết mỡ.",
                chu_de = "meal-prep",
                hinh_anh_urls = ["https://cdn.test/gymbase-mealprep.jpg"],
            },
            CancellationToken.None);

        var allFeed = await service.BLGetFeedAsync("for-you", new PagingRequest(), CancellationToken.None);
        var workoutFeed = await service.BLGetFeedAsync("workout", new PagingRequest(), CancellationToken.None);
        var knowledgeFeed = await service.BLGetFeedAsync("knowledge", new PagingRequest(), CancellationToken.None);

        Assert.Equal(2, allFeed.data.Count);
        Assert.Single(workoutFeed.data);
        Assert.Contains("Buổi Push", workoutFeed.data[0].noi_dung);
        Assert.Single(knowledgeFeed.data);
        Assert.Contains("Meal prep", knowledgeFeed.data[0].noi_dung);
    }

    [Fact]
    public async Task Blocked_users_cannot_see_each_others_posts_or_comments()
    {
        var tacGia = Guid.NewGuid();
        var biChan = Guid.NewGuid();
        var baiToi = await CreateService().BLCreateAsync(new BaiVietCreateDto { noi_dung = "Bài của tôi" }, CancellationToken.None);
        var baiHo = await CreateService(tacGia).BLCreateAsync(new BaiVietCreateDto { noi_dung = "Bài của họ" }, CancellationToken.None);
        await CreateService(biChan).BLAddCommentAsync(baiToi.Id, new BinhLuanCreateDto { noi_dung = "Chào" }, CancellationToken.None);
        _postRepository.SeedBlock(TestUserId, biChan);
        _postRepository.SeedBlock(tacGia, TestUserId);

        var toi = CreateService();

        await Assert.ThrowsAsync<NotFoundException>(() => toi.BLGetByIdAsync(baiHo.Id, CancellationToken.None));
        await Assert.ThrowsAsync<NotFoundException>(() => toi.BLGetCommentsAsync(baiHo.Id, CancellationToken.None));
        Assert.Empty(await toi.BLGetByTacGiaAsync(tacGia, 10, CancellationToken.None));
        Assert.Empty(await toi.BLGetCommentsAsync(baiToi.Id, CancellationToken.None));
    }

    [Fact]
    public async Task Saved_posts_are_listed_per_account_until_unsaved()
    {
        var toi = CreateService();
        var bai = await toi.BLCreateAsync(new BaiVietCreateDto { noi_dung = "Bài hay" }, CancellationToken.None);

        await toi.BLSetSavedAsync(bai.Id, true, CancellationToken.None);
        await toi.BLSetSavedAsync(bai.Id, true, CancellationToken.None);

        var daLuu = await toi.BLGetSavedAsync(null, 10, CancellationToken.None);
        Assert.True(Assert.Single(daLuu.data).da_luu);
        Assert.Empty((await CreateService(Guid.NewGuid()).BLGetSavedAsync(null, 10, CancellationToken.None)).data);

        await toi.BLSetSavedAsync(bai.Id, false, CancellationToken.None);
        Assert.Empty((await toi.BLGetSavedAsync(null, 10, CancellationToken.None)).data);
    }

    [Fact]
    public async Task Feed_cursor_returns_each_post_once_and_rejects_a_broken_cursor()
    {
        var service = CreateService();
        for (var i = 0; i < 3; i++)
        {
            await service.BLCreateAsync(new BaiVietCreateDto { noi_dung = $"Bài {i}" }, CancellationToken.None);
        }

        var dau = await service.BLGetFeedCursorAsync("for-you", null, 2, CancellationToken.None);
        var sau = await service.BLGetFeedCursorAsync("for-you", dau.meta.cursor, 2, CancellationToken.None);

        Assert.True(dau.meta.has_more);
        Assert.False(sau.meta.has_more);
        Assert.Equal(3, dau.data.Concat(sau.data).Select(b => b.Id).Distinct().Count());
        await Assert.ThrowsAsync<ValidationFailedException>(
            () => service.BLGetFeedCursorAsync("for-you", "hong", 2, CancellationToken.None));
    }

    [Fact]
    public async Task AddComment_creates_comment_and_increments_post_comment_count()
    {
        var service = CreateService();
        var post = await service.BLCreateAsync(
            new BaiVietCreateDto { noi_dung = "Bài viết thảo luận" },
            CancellationToken.None);

        var comment = await service.BLAddCommentAsync(
            post.Id,
            new BinhLuanCreateDto { noi_dung = "Quá tuyệt vời!" },
            CancellationToken.None);

        Assert.Equal("Quá tuyệt vời!", comment.noi_dung);

        var comments = await service.BLGetCommentsAsync(post.Id, CancellationToken.None);
        Assert.Single(comments);

        var updatedPost = await service.BLGetByIdAsync(post.Id, CancellationToken.None);
        Assert.Equal(1, updatedPost.so_binh_luan);
    }
}
