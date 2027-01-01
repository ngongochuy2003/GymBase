using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.TestDoubles;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;

namespace GymBase.IntegrationTests;

/// <summary>
/// Kiểm thử tích hợp cho các luồng GymBase V1 bổ sung: Kết nối (OD-03-06), Tin nhắn chờ, Hồ sơ công khai,
/// Tham gia lộ trình (OD-07) và Tìm PT (QA01-QA09).
/// </summary>
public sealed class BoSungV1IntegrationTests : IAsyncLifetime
{
    private static readonly Guid PtId = Guid.Parse("0193f0a0-0000-7000-8000-000000000002");
    private static readonly Guid HocVienId = Guid.Parse("0193f0a0-0000-7000-8000-000000000004");
    private static readonly Guid HocVienKhacId = Guid.Parse("0193f0a0-0000-7000-8000-000000000099");

    private WebApplication _app = null!;

    public async Task InitializeAsync() => _app = await TestApp.StartAsync();

    public async Task DisposeAsync() => await _app.DisposeAsync();

    private HttpClient Client(Guid userId, string role = "User") => TestApp.ClientFor(_app, userId, role);

    private void SeedHoSos()
    {
        var store = _app.Services.GetRequiredService<InMemoryHoSoNguoiDungStore>();
        store.Set(new ho_so_nguoi_dung
        {
            tai_khoan_id = PtId,
            loai_nguoi_dung = LoaiNguoiDung.pt,
            ten_hien_thi = "PT Minh",
            ten_nguoi_dung = "pt.minh",
            che_do_hien_thi = CheDoHienThi.cong_khai,
            cho_phep_ket_ban = true,
            cho_phep_theo_doi = true,
            ngay_tao = DateTime.UtcNow,
        });
        store.SetPt(new ho_so_pt
        {
            ho_so_id = PtId,
            chuyen_mon = ["tang_co"],
            so_nam_kinh_nghiem = 5,
            trang_thai_xac_minh = TrangThaiXacMinh.da_xac_minh,
            ngay_tao = DateTime.UtcNow,
        });

        store.Set(new ho_so_nguoi_dung
        {
            tai_khoan_id = HocVienId,
            loai_nguoi_dung = LoaiNguoiDung.hoc_vien,
            ten_hien_thi = "HV Huy",
            ten_nguoi_dung = "hv.huy",
            cong_khai_chi_so = false,
            che_do_hien_thi = CheDoHienThi.cong_khai,
            cho_phep_ket_ban = true,
            cho_phep_theo_doi = true,
            ngay_tao = DateTime.UtcNow,
        });

        store.Set(new ho_so_nguoi_dung
        {
            tai_khoan_id = HocVienKhacId,
            loai_nguoi_dung = LoaiNguoiDung.ca_hai,
            ten_hien_thi = "Ca Hai Lan",
            ten_nguoi_dung = "cahai.lan",
            che_do_hien_thi = CheDoHienThi.cong_khai,
            cho_phep_ket_ban = true,
            cho_phep_theo_doi = true,
            ngay_tao = DateTime.UtcNow,
        });
        store.SetPt(new ho_so_pt
        {
            ho_so_id = HocVienKhacId,
            chuyen_mon = ["giam_mo"],
            so_nam_kinh_nghiem = 2,
            trang_thai_xac_minh = TrangThaiXacMinh.chua_xac_minh,
            ngay_tao = DateTime.UtcNow,
        });
    }

    [Fact]
    public async Task DanhSachDaChan_ChanRoiBoChan()
    {
        SeedHoSos();
        var ptClient = Client(PtId);
        var chanRes = await ptClient.PostAsync($"/api/v1/mob/ket-noi/chan/{HocVienId}", null);
        Assert.Equal(HttpStatusCode.OK, chanRes.StatusCode);

        var daChan = await ptClient.GetFromJsonAsync<JsonElement>("/api/v1/mob/ket-noi/chan");
        var nguoi = Assert.Single(daChan.EnumerateArray());
        Assert.Equal(HocVienId, nguoi.GetProperty("tai_khoan_id").GetGuid());

        await ptClient.DeleteAsync($"/api/v1/mob/ket-noi/chan/{HocVienId}");
        var sauBoChan = await ptClient.GetFromJsonAsync<JsonElement>("/api/v1/mob/ket-noi/chan");
        Assert.Equal(0, sauBoChan.GetArrayLength());
    }

    [Fact]
    public async Task KetBan_ChapNhanTuTheoDoiHaiChieu_BoTheoDoiVanLaBan_VaThemVaoLoTrinh()
    {
        SeedHoSos();
        var ptClient = Client(PtId);
        var hvClient = Client(HocVienId);

        // QA03: Gửi lời mời -> chưa vào danh sách học viên
        var guiRes = await ptClient.PostAsync($"/api/v1/mob/ket-noi/ket-ban/{HocVienId}", null);
        Assert.Equal(HttpStatusCode.OK, guiRes.StatusCode);
        var guiJson = await guiRes.Content.ReadFromJsonAsync<JsonElement>();
        var loiMoiId = guiJson.GetProperty("loi_moi_id").GetGuid();

        var duDieuKienTruoc = await ptClient.GetFromJsonAsync<JsonElement>("/api/v1/mob/ban-be");
        Assert.Equal(0, duDieuKienTruoc.GetProperty("data").GetArrayLength());

        // QA04: Chấp nhận -> Bạn bè & tự động theo dõi 2 chiều
        var chapNhanRes = await hvClient.PostAsync($"/api/v1/mob/ket-noi/loi-moi/{loiMoiId}/chap-nhan", null);
        Assert.Equal(HttpStatusCode.OK, chapNhanRes.StatusCode);
        var chapNhanJson = await chapNhanRes.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("ban_be", chapNhanJson.GetProperty("trang_thai_ket_ban").GetString());
        Assert.True(chapNhanJson.GetProperty("dang_theo_doi").GetBoolean());
        Assert.True(chapNhanJson.GetProperty("duoc_theo_doi").GetBoolean());

        // QA06: Bỏ theo dõi bạn bè -> vẫn là bạn
        var boTheoDoiRes = await ptClient.DeleteAsync($"/api/v1/mob/ket-noi/theo-doi/{HocVienId}");
        Assert.Equal(HttpStatusCode.OK, boTheoDoiRes.StatusCode);
        var boTheoDoiJson = await boTheoDoiRes.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("ban_be", boTheoDoiJson.GetProperty("trang_thai_ket_ban").GetString());
        Assert.False(boTheoDoiJson.GetProperty("dang_theo_doi").GetBoolean());

        // QA07: Bạn bè đủ vai trò -> có trong danh sách để mời vào lộ trình
        var duDieuKienSau = await ptClient.GetFromJsonAsync<JsonElement>("/api/v1/mob/ban-be");
        Assert.Equal(1, duDieuKienSau.GetProperty("data").GetArrayLength());
    }

    [Fact]
    public async Task TinNhanCho_ChiMotTinVanBan_ChapNhanXongNhanTrucTiep()
    {
        SeedHoSos();
        var clientA = Client(PtId);
        var clientB = Client(HocVienKhacId);

        var gui1 = await clientA.PostAsJsonAsync("/api/v1/mob/tin-nhan/gui", new
        {
            nguoi_nhan_id = HocVienKhacId,
            ma_tin_nhan_client = Guid.CreateVersion7(),
            noi_dung = "Xin chào bạn",
        });
        Assert.Equal(HttpStatusCode.OK, gui1.StatusCode);
        var tin1 = await gui1.Content.ReadFromJsonAsync<JsonElement>();
        var hoiThoaiId = tin1.GetProperty("cuoc_tro_chuyen_id").GetGuid();

        var gui2 = await clientA.PostAsJsonAsync("/api/v1/mob/tin-nhan/gui", new
        {
            cuoc_tro_chuyen_id = hoiThoaiId,
            ma_tin_nhan_client = Guid.CreateVersion7(),
            noi_dung = "Tin thứ 2 bị chặn",
        });
        Assert.Equal(HttpStatusCode.UnprocessableEntity, gui2.StatusCode);

        var chapNhan = await clientB.PostAsync($"/api/v1/mob/tin-nhan/hoi-thoai/{hoiThoaiId}/chap-nhan", null);
        Assert.Equal(HttpStatusCode.OK, chapNhan.StatusCode);

        var gui3 = await clientA.PostAsJsonAsync("/api/v1/mob/tin-nhan/gui", new
        {
            cuoc_tro_chuyen_id = hoiThoaiId,
            ma_tin_nhan_client = Guid.CreateVersion7(),
            noi_dung = "Đã chấp nhận rồi",
        });
        Assert.Equal(HttpStatusCode.OK, gui3.StatusCode);
    }

    [Fact]
    public async Task TimPt_Va_XemHoSoCongKhai_DungQuyenVaVaiTro()
    {
        SeedHoSos();
        var client = Client(HocVienId);

        // QA01: Tìm PT trả cả PT và CaHai, lọc đúng kinh nghiệm
        var ptRes = await client.GetFromJsonAsync<JsonElement>("/api/v1/mob/pt?kinh_nghiem=tren_3_nam");
        Assert.Equal(1, ptRes.GetProperty("data").GetArrayLength());
        Assert.Equal("PT Minh", ptRes.GetProperty("data")[0].GetProperty("ten_hien_thi").GetString());

        // QA02 & CaHai dùng view PT
        var hoSoCaHai = await client.GetFromJsonAsync<JsonElement>($"/api/v1/mob/ho-so/{HocVienKhacId}");
        Assert.Equal("pt", hoSoCaHai.GetProperty("view_hien_thi").GetString());
        Assert.False(hoSoCaHai.GetProperty("la_chinh_chu").GetBoolean());
    }
}
