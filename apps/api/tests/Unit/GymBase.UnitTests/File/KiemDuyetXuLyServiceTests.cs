using GymBase.BLFile.BLFiles;
using GymBase.BLFile.BLKiemDuyet;
using GymBase.BLFile.BLProcessing;
using GymBase.BLFile.BLStorage;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.KiemDuyet;
using GymBase.TestDoubles;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit;

namespace GymBase.UnitTests.File;

internal sealed class FakeContentModerator(Func<string, KetQuaQuetAiDto> rule) : IContentModerator
{
    public int SoLanQuetAnh { get; private set; }
    public int SoLanQuetVideo { get; private set; }

    public Task<KetQuaQuetAiDto> BLQuetAnhAsync(Stream noiDung, string tenTep, string loaiMime, CancellationToken ct = default)
    {
        SoLanQuetAnh++;
        return Task.FromResult(rule("image"));
    }

    public Task<KetQuaQuetAiDto> BLQuetVideoAsync(Stream noiDung, string tenTep, string loaiMime, CancellationToken ct = default)
    {
        SoLanQuetVideo++;
        return Task.FromResult(rule("video"));
    }
}

internal sealed class FakeImageProcessor : IImageProcessor
{
    public Task<ProcessedImage> XuLyAsync(
        Stream input, string mime, int anhXemTruocCanhDaiPx = 480, int anhXemTruocChatLuong = 75, CancellationToken ct = default) =>
        Task.FromResult(new ProcessedImage([0xFF, 0xD8, 0xFF, 0xD9], 1080, 1350, "LEHV6nWB2yk8pyo0adR*.7kCMdnj", [0xFF, 0xD8, 0xFF, 0xD9]));
}

internal sealed class RecordingKiemDuyetHandler : IKiemDuyetHoanTatHandler
{
    public List<SuKienKiemDuyetTepTin> SuKiens { get; } = [];

    public Task BLXuLyKetQuaKiemDuyetAsync(SuKienKiemDuyetTepTin suKien, CancellationToken ct = default)
    {
        SuKiens.Add(suKien);
        return Task.CompletedTask;
    }
}

public class KiemDuyetXuLyServiceTests
{
    private readonly MemoryFileStorage _storage = new();
    private readonly InMemoryTepTinRepository _tepTins = new(new InMemoryStore<tep_tin>());
    private readonly InMemoryKiemDuyetJobRepository _jobs = new(new InMemoryStore<kiem_duyet_job>());
    private readonly InMemoryKetQuaKiemDuyetRepository _ketQuas = new(new InMemoryStore<ket_qua_kiem_duyet>());
    private readonly RecordingKiemDuyetHandler _handler = new();
    private readonly ModerationOptions _options = new() { WorkerBatchSize = 2, MaxAttempts = 3, LeaseMinutes = 5 };

    private KiemDuyetXuLyService TaoService(IContentModerator moderator) =>
        new(
            _jobs,
            _ketQuas,
            _tepTins,
            new MemoryStorageResolver(_storage),
            new FakeImageProcessor(),
            moderator,
            [_handler],
            Options.Create(_options),
            Options.Create(new StorageOptions()),
            TimeProvider.System,
            NullLogger<KiemDuyetXuLyService>.Instance);

    private async Task<(tep_tin Tep, kiem_duyet_job Job)> TaoTepVaJobAsync(string mime = "image/jpeg")
    {
        var now = DateTime.UtcNow;
        var id = Guid.CreateVersion7();
        var s3Key = $"post/2026/12/{id}{FilePolicy.DuoiTep(mime)}";
        var tep = new tep_tin
        {
            Id = id,
            nguoi_tai_len_id = Guid.CreateVersion7(),
            muc_dich = "post",
            s3_bucket = "MINIO",
            s3_key = s3Key,
            loai_mime = mime,
            kich_thuoc_byte = 1024,
            che_do_truy_cap = CheDoTruyCap.cong_khai,
            trang_thai = TrangThaiTepTin.da_tai_len,
            trang_thai_kiem_duyet = TrangThaiKiemDuyet.cho_kiem_duyet,
            object_version_hash = "etag-v1",
            ngay_tao = now,
            ngay_xac_nhan = now,
        };
        await _tepTins.DLInsertAsync(tep, CancellationToken.None);
        _storage.Objects[FilePolicy.KeyCachLy(s3Key)] = (MauByte.Jpeg, mime);

        var job = new kiem_duyet_job
        {
            Id = Guid.CreateVersion7(),
            tep_tin_id = tep.Id,
            object_version_hash = "etag-v1",
            policy_version = "v1.0",
            trang_thai = TrangThaiJobKiemDuyet.cho,
            so_lan_thu = 0,
            thoi_diem_chay_tiep = now.AddSeconds(-1),
            ngay_tao = now,
        };
        await _jobs.DLInsertAsync(job, CancellationToken.None);
        return (tep, job);
    }

    [Fact]
    public async Task Anh_sach_duoc_duyet_phat_hanh_ban_sach_va_goi_handler()
    {
        var (tep, job) = await TaoTepVaJobAsync("image/jpeg");
        var moderator = new FakeContentModerator(_ => new KetQuaQuetAiDto(
            0.05, "APPROVED", "normal", null, 1080, 1350, null, null, "falconsai@v1", "v1.0"));

        var daXuLy = await TaoService(moderator).BLXuLyJobChoKiemDuyetAsync();

        Assert.Equal(1, daXuLy);
        Assert.Equal(1, moderator.SoLanQuetAnh);
        Assert.True(_storage.Objects.ContainsKey(tep.s3_key));

        var tepMoi = await _tepTins.DLGetByIdAsync(tep.Id, CancellationToken.None);
        Assert.Equal(TrangThaiKiemDuyet.da_duyet, tepMoi!.trang_thai_kiem_duyet);
        Assert.NotNull(tepMoi.blurhash);
        Assert.NotNull(tepMoi.ngay_duyet);
        Assert.True(tepMoi.co_anh_xem_truoc);
        Assert.True(_storage.Objects.ContainsKey(FilePolicy.KeyAnhXemTruoc(tep.s3_key)));

        var jobMoi = await _jobs.DLGetByIdAsync(job.Id, CancellationToken.None);
        Assert.Equal(TrangThaiJobKiemDuyet.xong, jobMoi!.trang_thai);

        Assert.Single(_handler.SuKiens);
        Assert.Equal("da_duyet", _handler.SuKiens[0].TrangThaiKiemDuyetMoi);
    }

    [Fact]
    public async Task Video_nghi_van_chuyen_can_xem_xet_khong_copy_sang_approved()
    {
        var (tep, _) = await TaoTepVaJobAsync("video/mp4");
        var moderator = new FakeContentModerator(_ => new KetQuaQuetAiDto(
            0.68, "REVIEW", "normal", "nsfw_borderline", 1280, 720, 18.5, "[{\"offset_sec\":4.5,\"score\":0.68}]", "falconsai@v1", "v1.0"));

        await TaoService(moderator).BLXuLyJobChoKiemDuyetAsync();

        Assert.Equal(1, moderator.SoLanQuetVideo);
        Assert.False(_storage.Objects.ContainsKey(tep.s3_key));

        var tepMoi = await _tepTins.DLGetByIdAsync(tep.Id, CancellationToken.None);
        Assert.Equal(TrangThaiKiemDuyet.can_xem_xet, tepMoi!.trang_thai_kiem_duyet);
        Assert.Equal(18.5, tepMoi.thoi_luong_giay);

        var kq = await _ketQuas.DLFindLatestByTepTinIdAsync(tep.Id);
        Assert.NotNull(kq);
        Assert.Equal(0.68, kq!.diem_toi_da);
        Assert.Contains("4.5", kq.moc_thoi_gian_gan_co);
    }

    [Fact]
    public async Task Video_duoc_duyet_chep_nguyen_va_xep_hang_tao_anh_xem_truoc()
    {
        var (tep, _) = await TaoTepVaJobAsync("video/mp4");
        var moderator = new FakeContentModerator(_ => new KetQuaQuetAiDto(
            0.05, "APPROVED", "normal", null, 1280, 720, 12.0, null, "falconsai@v1", "v1.0"));

        await TaoService(moderator).BLXuLyJobChoKiemDuyetAsync();

        Assert.True(_storage.Objects.ContainsKey(tep.s3_key));
        var tepMoi = await _tepTins.DLGetByIdAsync(tep.Id, CancellationToken.None);
        Assert.Equal(TrangThaiKiemDuyet.da_duyet, tepMoi!.trang_thai_kiem_duyet);
        Assert.Equal(TrangThaiXuLyTepTin.cho_xu_ly, tepMoi.trang_thai_xu_ly);
    }

    [Fact]
    public async Task Loi_ky_thuat_422_tu_choi_ngay_khong_retry()
    {
        var (tep, job) = await TaoTepVaJobAsync("video/mp4");
        var moderator = new FakeContentModerator(_ => throw new MediaKhongHopLeException("VIDEO_TOO_LONG", "Video vượt 30s."));

        await TaoService(moderator).BLXuLyJobChoKiemDuyetAsync();

        var tepMoi = await _tepTins.DLGetByIdAsync(tep.Id, CancellationToken.None);
        Assert.Equal(TrangThaiKiemDuyet.tu_choi, tepMoi!.trang_thai_kiem_duyet);
        Assert.Equal("VIDEO_TOO_LONG", tepMoi.ma_ly_do_kiem_duyet);

        var jobMoi = await _jobs.DLGetByIdAsync(job.Id, CancellationToken.None);
        Assert.Equal(TrangThaiJobKiemDuyet.xong, jobMoi!.trang_thai);
    }

    [Fact]
    public async Task Loi_ai_mang_retry_toi_da_3_lan_roi_chuyen_can_xem_xet_khong_tu_duyet()
    {
        var (tep, job) = await TaoTepVaJobAsync("image/jpeg");
        var moderator = new FakeContentModerator(_ => throw new HttpRequestException("AI down"));
        var svc = TaoService(moderator);

        for (var i = 0; i < 3; i++)
        {
            var j = await _jobs.DLGetByIdAsync(job.Id, CancellationToken.None);
            j!.thoi_diem_chay_tiep = DateTime.UtcNow.AddSeconds(-1);
            await _jobs.DLUpdateAsync(j, CancellationToken.None);
            await svc.BLXuLyJobChoKiemDuyetAsync();
        }

        Assert.False(_storage.Objects.ContainsKey(tep.s3_key));
        var tepMoi = await _tepTins.DLGetByIdAsync(tep.Id, CancellationToken.None);
        Assert.Equal(TrangThaiKiemDuyet.can_xem_xet, tepMoi!.trang_thai_kiem_duyet);
        Assert.Equal("ai_worker_error", tepMoi.ma_ly_do_kiem_duyet);

        var jobMoi = await _jobs.DLGetByIdAsync(job.Id, CancellationToken.None);
        Assert.Equal(TrangThaiJobKiemDuyet.loi, jobMoi!.trang_thai);
        Assert.Equal(3, jobMoi.so_lan_thu);
    }

    [Fact]
    public async Task Nguoi_khac_khong_lay_duoc_url_khi_tep_chua_duyet()
    {
        var options = new StorageOptions
        {
            DefaultProvider = "MINIO",
            BucketName = "MINIO",
            RequireModerationBeforePublish = true,
        };
        var chuSoHuu = Guid.CreateVersion7();
        var nguoiKhac = Guid.CreateVersion7();
        var service = new TepTinService(
            new MemoryStorageResolver(_storage),
            _tepTins,
            [],
            Options.Create(options),
            TimeProvider.System,
            NullLogger<TepTinService>.Instance,
            _jobs);

        var xin = await service.BLXinUploadAsync(chuSoHuu, new XinUploadRequestDto("post", "image/jpeg", MauByte.Jpeg.Length, "gym.jpg"));
        _storage.Objects[FilePolicy.KeyTam(xin.FileId)] = (MauByte.Jpeg, "image/jpeg");
        await service.BLXacNhanUploadAsync(chuSoHuu, xin.FileId);

        // Gắn vào bài viết giả lập
        var tep = await _tepTins.DLGetByIdAsync(xin.FileId, CancellationToken.None);
        tep!.trang_thai = TrangThaiTepTin.da_lien_ket;
        tep.loai_doi_tuong = LoaiDoiTuongTepTin.bai_viet;
        tep.doi_tuong_id = Guid.CreateVersion7();
        await _tepTins.DLUpdateAsync(tep, CancellationToken.None);

        // Chủ sở hữu xem được bản quarantine của mình
        var urlChu = await service.BLLayUrlsAsync(chuSoHuu, [xin.FileId]);
        Assert.True(urlChu.ContainsKey(xin.FileId));
        Assert.Contains("quarantine/", urlChu[xin.FileId].Url);
        Assert.Null(urlChu[xin.FileId].ThumbnailUrl);

        // Người khác tuyệt đối không nhận được URL khi chưa duyệt
        var urlKhac = await service.BLLayUrlsAsync(nguoiKhac, [xin.FileId]);
        Assert.Empty(urlKhac);
    }
}
