using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.BLFile.BLStorage;
using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.TestDoubles;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;

namespace GymBase.IntegrationTests;

/// <summary>
/// Kiểm thử tích hợp qua HTTP cho toàn bộ đầu API Mobile kiểm duyệt/khiếu nại/báo cáo
/// và đầu API Admin chờ sẵn (<c>/api/v1/web/kiem-duyet</c>, <c>/api/v1/web/bao-cao</c>).
/// </summary>
public sealed class KiemDuyetVaBaoCaoTests : IAsyncLifetime
{
    private const string MobFiles = "/api/v1/mob/files";
    private const string MobBaoCao = "/api/v1/mob/bao-cao";
    private const string WebKiemDuyet = "/api/v1/web/kiem-duyet";
    private const string WebBaoCao = "/api/v1/web/bao-cao";

    private static readonly Guid UserId = Guid.Parse("0193f0a0-0000-7000-8000-000000000101");
    private static readonly Guid AdminId = Guid.Parse("0193f0a0-0000-7000-8000-000000000199");
    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0, 0x10, 0x4A, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1];

    private WebApplication _app = null!;

    public async Task InitializeAsync() =>
        _app = await TestApp.StartAsync(cauHinhThem: services =>
        {
            services.Configure<StorageOptions>(o => o.RequireModerationBeforePublish = true);
        });

    public async Task DisposeAsync() => await _app.DisposeAsync();

    private HttpClient UserClient => TestApp.ClientFor(_app, UserId, "User");
    private HttpClient AdminClient => TestApp.ClientFor(_app, AdminId, "Admin");
    private FakeFileStorage Storage => _app.Services.GetRequiredService<FakeFileStorage>();

    [Fact]
    public async Task User_thuong_goi_api_admin_kiem_duyet_va_bao_cao_bi_chan_403()
    {
        var r1 = await UserClient.GetAsync($"{WebKiemDuyet}/hang-cho");
        var r2 = await UserClient.GetAsync($"{WebKiemDuyet}/thong-ke");
        var r3 = await UserClient.GetAsync(WebBaoCao);

        Assert.Equal(HttpStatusCode.Forbidden, r1.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, r2.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, r3.StatusCode);
    }

    [Fact]
    public async Task Luong_upload_quarantine_duyet_admin_tu_choi_khieu_nai_va_thong_ke()
    {
        // 1. User xin upload và confirm -> tệp vào vùng quarantine và trạng thái cho_kiem_duyet
        var xinResp = await UserClient.PostAsJsonAsync($"{MobFiles}/upload-url", new
        {
            muc_dich = "post",
            loai_mime = "image/jpeg",
            kich_thuoc_byte = Jpeg.Length,
            ten_tep = "tap-gym.jpg",
        });
        Assert.Equal(HttpStatusCode.OK, xinResp.StatusCode);
        var fileId = (await xinResp.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("file_id").GetGuid();
        Storage.Objects[$"tmp/{fileId}"] = (Jpeg, "image/jpeg");

        var confirmResp = await UserClient.PostAsync($"{MobFiles}/{fileId}/confirm", null);
        Assert.Equal(HttpStatusCode.OK, confirmResp.StatusCode);

        // 2. User tra cứu trạng thái kiểm duyệt -> "cho_kiem_duyet"
        var statusResp = await UserClient.GetAsync($"{MobFiles}/{fileId}/status");
        Assert.Equal(HttpStatusCode.OK, statusResp.StatusCode);
        var statusJson = await statusResp.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("cho_kiem_duyet", statusJson.GetProperty("trang_thai_kiem_duyet").GetString());
        Assert.Equal("Đang kiểm duyệt", statusJson.GetProperty("thong_diep").GetString());

        // 3. Admin từ chối tệp qua API Admin chờ sẵn
        var rejectResp = await AdminClient.PostAsJsonAsync($"{WebKiemDuyet}/{fileId}/quyet-dinh", new
        {
            hanh_dong = "REJECT",
            ma_ly_do = "nsfw_explicit",
            ghi_chu = "Vi phạm chính sách",
        });
        Assert.Equal(HttpStatusCode.OK, rejectResp.StatusCode);
        var rejectJson = await rejectResp.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("tu_choi", rejectJson.GetProperty("trang_thai_kiem_duyet").GetString());
        Assert.True(rejectJson.GetProperty("co_the_khieu_nai").GetBoolean());

        // 4. User gửi yêu cầu xem xét lại (khiếu nại) -> tệp quay lại hàng chờ Admin (can_xem_xet)
        var appealResp = await UserClient.PostAsJsonAsync($"{MobFiles}/{fileId}/appeal", new
        {
            ly_do = "Đây là ảnh tập gym hợp lệ mặc sports bra.",
        });
        Assert.Equal(HttpStatusCode.OK, appealResp.StatusCode);

        // 5. Admin kiểm tra hàng chờ -> thấy tệp có co_khieu_nai_mo = true
        var queueResp = await AdminClient.GetAsync($"{WebKiemDuyet}/hang-cho");
        Assert.Equal(HttpStatusCode.OK, queueResp.StatusCode);
        var queueJson = await queueResp.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(1, queueJson.GetProperty("total").GetInt32());
        Assert.True(queueJson.GetProperty("items")[0].GetProperty("co_khieu_nai_mo").GetBoolean());

        // 6. Admin xem chi tiết tệp -> có preview_url ngắn hạn và khieu_nai_ly_do
        var detailResp = await AdminClient.GetAsync($"{WebKiemDuyet}/{fileId}");
        Assert.Equal(HttpStatusCode.OK, detailResp.StatusCode);
        var detailJson = await detailResp.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Contains("quarantine/", detailJson.GetProperty("preview_url").GetString());
        Assert.Contains("sports bra", detailJson.GetProperty("khieu_nai_ly_do").GetString());

        // 7. Admin kiểm tra thống kê
        var statsResp = await AdminClient.GetAsync($"{WebKiemDuyet}/thong-ke");
        Assert.Equal(HttpStatusCode.OK, statsResp.StatusCode);
        var statsJson = await statsResp.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(1, statsJson.GetProperty("can_xem_xet").GetInt32());
    }

    [Fact]
    public async Task Bao_cao_vi_pham_chong_spam_va_admin_xu_ly_an_khan_cap()
    {
        var baiVietId = Guid.CreateVersion7();
        var baiVietStore = _app.Services.GetRequiredService<InMemoryStore<bai_viet>>();
        baiVietStore.TryAdd(new bai_viet
        {
            Id = baiVietId,
            tac_gia_id = Guid.CreateVersion7(),
            noi_dung = "Bài viết cần kiểm tra",
            trang_thai = TrangThaiBaiViet.da_dang,
            che_do_hien_thi = CheDoHienThi.cong_khai,
            ngay_tao = DateTime.UtcNow,
        });

        // 1. User gửi báo cáo lần 1 -> 201 Created
        var r1 = await UserClient.PostAsJsonAsync(MobBaoCao, new
        {
            loai_doi_tuong = "bai_viet",
            doi_tuong_id = baiVietId,
            ly_do = "noi_dung_xau",
            mo_ta = "Nội dung phản cảm",
            muc_do_nghiem_trong = true,
        });
        Assert.Equal(HttpStatusCode.Created, r1.StatusCode);
        var reportId = (await r1.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();

        // 2. User gửi trùng báo cáo khi báo cáo cũ còn mở -> 422 chống spam
        var r2 = await UserClient.PostAsJsonAsync(MobBaoCao, new
        {
            loai_doi_tuong = "bai_viet",
            doi_tuong_id = baiVietId,
            ly_do = "noi_dung_xau",
        });
        Assert.Equal(HttpStatusCode.UnprocessableEntity, r2.StatusCode);

        // 3. Admin lấy danh sách báo cáo nghiêm trọng và bấm xử lý + ẩn khẩn cấp
        var listResp = await AdminClient.GetAsync($"{WebBaoCao}?chi_nghiem_trong=true");
        Assert.Equal(HttpStatusCode.OK, listResp.StatusCode);
        var listJson = await listResp.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(1, listJson.GetProperty("total").GetInt32());

        // Sửa bài sau khi bị báo cáo: bản chụp vẫn giữ nội dung lúc gửi.
        var daSua = baiVietStore.Find(baiVietId)!;
        daSua.noi_dung = "Đã sửa";
        baiVietStore.TryReplace(daSua);
        var sauKhiSua = await (await AdminClient.GetAsync(WebBaoCao)).Content.ReadFromJsonAsync<JsonElement>();
        var dong = sauKhiSua.GetProperty("items")[0];
        Assert.Equal("Bài viết cần kiểm tra", dong.GetProperty("ban_chup").GetProperty("noi_dung").GetString());
        Assert.Equal("Đã sửa", dong.GetProperty("doi_tuong").GetProperty("noi_dung").GetString());

        var resolveResp = await AdminClient.PostAsJsonAsync($"{WebBaoCao}/{reportId}/xu-ly", new
        {
            trang_thai = "da_giai_quyet",
            ghi_chu_xu_ly = "Đã xác minh vi phạm và ẩn bài.",
            an_khan_cap = true,
        });
        Assert.Equal(HttpStatusCode.OK, resolveResp.StatusCode);

        var baiVietSau = baiVietStore.Find(baiVietId);
        Assert.Equal(TrangThaiBaiViet.an, baiVietSau!.trang_thai);

        var daXuLy = await (await AdminClient.GetAsync($"{WebBaoCao}?trang_thai=da_giai_quyet")).Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("an_noi_dung", daXuLy.GetProperty("items")[0].GetProperty("bien_phap").GetString());
    }

    [Fact]
    public async Task Bao_cao_binh_luan_kiem_ton_tai_va_tu_bao_cao()
    {
        var nguoiViet = Guid.CreateVersion7();
        var binhLuanId = Guid.CreateVersion7();
        var cuaMinhId = Guid.CreateVersion7();
        var store = _app.Services.GetRequiredService<InMemoryStore<tuong_tac_bai_viet>>();
        foreach (var (id, tacGia) in new[] { (binhLuanId, nguoiViet), (cuaMinhId, UserId) })
        {
            store.TryAdd(new tuong_tac_bai_viet
            {
                Id = id,
                bai_viet_id = Guid.CreateVersion7(),
                tai_khoan_id = tacGia,
                loai_tuong_tac = LoaiTuongTac.binh_luan,
                noi_dung = "Bình luận xúc phạm",
                ngay_tao = DateTime.UtcNow,
            });
        }

        Task<HttpResponseMessage> Gui(string loai, Guid id) => UserClient.PostAsJsonAsync(MobBaoCao, new
        {
            loai_doi_tuong = loai,
            doi_tuong_id = id,
            ly_do = "quay_roi",
        });

        Assert.Equal(HttpStatusCode.NotFound, (await Gui("tuong_tac_bai_viet", Guid.CreateVersion7())).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await Gui("tai_khoan", Guid.CreateVersion7())).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await Gui("tuong_tac_bai_viet", cuaMinhId)).StatusCode);
        Assert.Equal(HttpStatusCode.Created, (await Gui("tuong_tac_bai_viet", binhLuanId)).StatusCode);

        var danhSach = await (await AdminClient.GetAsync($"{WebBaoCao}?loai_doi_tuong=tuong_tac_bai_viet"))
            .Content.ReadFromJsonAsync<JsonElement>();
        var dong = Assert.Single(danhSach.GetProperty("items").EnumerateArray());
        Assert.Equal("Bình luận xúc phạm", dong.GetProperty("ban_chup").GetProperty("noi_dung").GetString());

        var xuLy = await AdminClient.PostAsJsonAsync($"{WebBaoCao}/{dong.GetProperty("id").GetGuid()}/xu-ly", new
        {
            trang_thai = "da_giai_quyet",
            ghi_chu_xu_ly = "Vi phạm.",
            an_khan_cap = true,
        });
        Assert.Equal(HttpStatusCode.OK, xuLy.StatusCode);
        Assert.NotNull(store.Find(binhLuanId)!.ngay_xoa);
    }

    [Fact]
    public async Task Bao_cao_nguoi_dung_hien_o_man_admin_va_dong_duoc()
    {
        var biBaoCao = Guid.CreateVersion7();
        _app.Services.GetRequiredService<InMemoryStore<tai_khoan>>()
            .TryAdd(new tai_khoan { Id = biBaoCao, ho_ten = "Người Bị Báo Cáo", vai_tro = "User" });

        var gui = await UserClient.PostAsJsonAsync(MobBaoCao, new
        {
            loai_doi_tuong = "tai_khoan",
            doi_tuong_id = biBaoCao,
            ly_do = "quay_roi",
            mo_ta = "Nhắn tin đe dọa.",
        });
        Assert.Equal(HttpStatusCode.Created, gui.StatusCode);

        var danhSach = await (await AdminClient.GetAsync($"{WebBaoCao}?loai_doi_tuong=tai_khoan"))
            .Content.ReadFromJsonAsync<JsonElement>();
        var dong = Assert.Single(danhSach.GetProperty("items").EnumerateArray());
        Assert.True(dong.GetProperty("doi_tuong").GetProperty("ton_tai").GetBoolean());
        Assert.Equal("Người Bị Báo Cáo", dong.GetProperty("doi_tuong").GetProperty("chu_so_huu").GetProperty("ten").GetString());

        var xuLy = await AdminClient.PostAsJsonAsync($"{WebBaoCao}/{dong.GetProperty("id").GetGuid()}/xu-ly", new
        {
            trang_thai = "bo_qua",
            ghi_chu_xu_ly = "Chưa đủ căn cứ.",
        });
        Assert.Equal(HttpStatusCode.OK, xuLy.StatusCode);
    }

    [Fact]
    public async Task Noi_dung_da_bao_cao_bi_an_voi_nguoi_bao_cao()
    {
        var tacGia = Guid.CreateVersion7();
        var baiId = Guid.CreateVersion7();
        var binhLuanId = Guid.CreateVersion7();
        _app.Services.GetRequiredService<InMemoryStore<bai_viet>>().TryAdd(new bai_viet
        {
            Id = baiId,
            tac_gia_id = tacGia,
            noi_dung = "Bài quảng cáo",
            trang_thai = TrangThaiBaiViet.da_dang,
            che_do_hien_thi = CheDoHienThi.cong_khai,
            ngay_tao = DateTime.UtcNow,
        });
        _app.Services.GetRequiredService<InMemoryStore<tuong_tac_bai_viet>>().TryAdd(new tuong_tac_bai_viet
        {
            Id = binhLuanId,
            bai_viet_id = baiId,
            tai_khoan_id = tacGia,
            loai_tuong_tac = LoaiTuongTac.binh_luan,
            noi_dung = "Bình luận xúc phạm",
            ngay_tao = DateTime.UtcNow,
        });

        async Task<int> SoBinhLuanThay() =>
            (await UserClient.GetFromJsonAsync<JsonElement>($"/api/v1/mob/baiviet/{baiId}/binh-luan")).GetArrayLength();
        async Task<int> SoBaiThay() =>
            (await UserClient.GetFromJsonAsync<JsonElement>("/api/v1/mob/baiviet/feed?page_size=50")).GetProperty("data").GetArrayLength();
        async Task BaoCao(string loai, Guid id) => Assert.Equal(HttpStatusCode.Created,
            (await UserClient.PostAsJsonAsync(MobBaoCao, new { loai_doi_tuong = loai, doi_tuong_id = id, ly_do = "spam" })).StatusCode);

        var baiTruoc = await SoBaiThay();
        Assert.Equal(1, await SoBinhLuanThay());

        await BaoCao("tuong_tac_bai_viet", binhLuanId);
        Assert.Equal(0, await SoBinhLuanThay());

        await BaoCao("bai_viet", baiId);
        Assert.Equal(baiTruoc - 1, await SoBaiThay());
    }

    [Theory]
    [InlineData("99", "spam", "loai_doi_tuong")]
    [InlineData("0", "spam", "loai_doi_tuong")]
    [InlineData("tai_khoan", "99", "ly_do")]
    public async Task Bao_cao_gui_ma_bang_so_tra_400(string loai, string lyDo, string truong)
    {
        var response = await UserClient.PostAsJsonAsync(
            MobBaoCao, new { loai_doi_tuong = loai, doi_tuong_id = Guid.CreateVersion7(), ly_do = lyDo });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var json = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(json.GetProperty("errors").TryGetProperty(truong, out _));
    }
}
