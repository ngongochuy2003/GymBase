using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.TestDoubles;

namespace GymBase.IntegrationTests;

/// <summary>Lịch sử check-in: `GET /lo-trinh/{id}/lich-su-check-in`.</summary>
public sealed partial class LoTrinhTests
{
    private Task<HttpResponseMessage> GoiLichSu(Guid nguoi, Guid loTrinhId, DateTimeOffset bayGio, string truyVan = "") =>
        GuiLuc(nguoi, bayGio, c => c.GetAsync($"{LoTrinh}/{loTrinhId}/lich-su-check-in{truyVan}"));

    private async Task<JsonElement> LichSu(Guid nguoi, Guid loTrinhId, DateTimeOffset bayGio, string truyVan = "")
    {
        var response = await GoiLichSu(nguoi, loTrinhId, bayGio, truyVan);
        Assert.True(response.StatusCode == HttpStatusCode.OK, await response.Content.ReadAsStringAsync());
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private static List<JsonElement> Dongs(JsonElement trang) => trang.GetProperty("data").EnumerateArray().ToList();

    private static string[] TomTat(JsonElement trang) => Dongs(trang)
        .Select(d => $"{DateOnly.Parse(Chu(d, "ngay")!).DayNumber - ThuHai.DayNumber} {Chu(d, "loai")} {Chu(d, "trang_thai")}")
        .ToArray();

    [Fact]
    public async Task Lich_su_xep_moi_truoc_va_co_ca_dong_bo_lo()
    {
        var (id, mot, _) = await CoHaiCheckIn();
        var anh = TaoAnhCheckIn(_hocVien);
        await Sua(_hocVien, mot, new { ket_qua = "da_an", anh_tep_tin_ids = new[] { anh } }, GioVietNam(ThuHai, 8));

        var trang = await LichSu(_hocVien, id, TruaThuTu);

        // Bữa sáng Thứ Tư còn trong khung nên chưa vào lịch sử.
        Assert.Equal(["1 bua_an cho_kiem_tra", "0 buoi_tap bo_lo", "0 bua_an cho_kiem_tra"], TomTat(trang));
        var boLo = Dongs(trang)[1];
        Assert.Equal("Upper A", Chu(boLo, "tieu_de"));
        Assert.Equal("17:30", Chu(boLo, "gio"));
        Assert.Equal("Ngực", Chu(boLo, "nhom_co"));
        Assert.Equal(1, boLo.GetProperty("tuan").GetInt32());
        Assert.Equal(JsonValueKind.Null, boLo.GetProperty("check_in_id").ValueKind);
        Assert.Equal(JsonValueKind.Null, boLo.GetProperty("ket_qua").ValueKind);
        var daGui = Dongs(trang)[2];
        Assert.Equal(mot, daGui.GetProperty("check_in_id").GetGuid());
        Assert.Equal("Bữa sáng", Chu(daGui, "tieu_de"));
        Assert.Equal("Yến mạch", Chu(daGui, "mo_ta"));
        Assert.Equal(550, daGui.GetProperty("kcal").GetInt32());
        Assert.Equal("da_an", Chu(daGui, "ket_qua"));
        Assert.Equal("Minh Quân", Chu(daGui.GetProperty("hoc_vien"), "ten_hien_thi"));
        Assert.StartsWith("https://fake.test/get/", Chu(daGui, "anh_url"));
        Assert.Equal(3, trang.GetProperty("meta").GetProperty("total").GetInt32());
    }

    [Theory]
    [InlineData("loai=buoi_tap", new[] { "0 buoi_tap bo_lo" })]
    [InlineData("loai=bua_an", new[] { "1 bua_an cho_kiem_tra", "0 bua_an dat" })]
    [InlineData("ket_qua=bo_lo", new[] { "0 buoi_tap bo_lo" })]
    [InlineData("ket_qua=da_check", new[] { "1 bua_an cho_kiem_tra", "0 bua_an dat" })]
    [InlineData("trang_thai=dat", new[] { "0 bua_an dat" })]
    [InlineData("trang_thai=cho_kiem_tra", new[] { "1 bua_an cho_kiem_tra" })]
    [InlineData("trang_thai=can_dieu_chinh", new string[0])]
    [InlineData("trang_thai=da_danh_gia", new[] { "0 bua_an dat" })]
    [InlineData("loai=buoi_tap&ket_qua=da_check", new string[0])]
    public async Task Lich_su_loc_theo_loai_ket_qua_va_trang_thai_duyet(string loc, string[] mongDoi)
    {
        var (id, mot, _) = await CoHaiCheckIn();
        Duyet(mot, TrangThaiNhatKy.dat);

        Assert.Equal(mongDoi, TomTat(await LichSu(_hocVien, id, TruaThuTu, "?" + loc)));
    }

    [Fact]
    public async Task So_luong_tinh_theo_loai_dang_loc_chu_khong_theo_trang_dang_tra()
    {
        var (id, mot, _) = await CoHaiCheckIn();
        Duyet(mot, TrangThaiNhatKy.can_dieu_chinh);

        var trang = await LichSu(_hocVien, id, TruaThuTu, "?ket_qua=da_check&page=2&page_size=1");

        Assert.Equal(["0 bua_an can_dieu_chinh"], TomTat(trang));
        Assert.Equal(2, trang.GetProperty("meta").GetProperty("total").GetInt32());
        var so = trang.GetProperty("so_luong");
        Assert.Equal(
            (1, 0, 1, 1),
            (so.GetProperty("cho_kiem_tra").GetInt32(), so.GetProperty("dat").GetInt32(),
                so.GetProperty("can_dieu_chinh").GetInt32(), so.GetProperty("bo_lo").GetInt32()));
        var buaAn = (await LichSu(_hocVien, id, TruaThuTu, "?loai=bua_an")).GetProperty("so_luong");
        Assert.Equal(0, buaAn.GetProperty("bo_lo").GetInt32());
    }

    [Theory]
    [InlineData("loai=can_nang")]
    [InlineData("ket_qua=da_an")]
    [InlineData("trang_thai=nhap")]
    public async Task Lich_su_tu_choi_bo_loc_la(string loc)
    {
        var id = await TaoTuThuHai(_pt, _hocVien);

        Assert.Equal(
            HttpStatusCode.BadRequest, (await GoiLichSu(_hocVien, id, GioVietNam(ThuHai, 8), "?" + loc)).StatusCode);
    }

    [Fact]
    public async Task Pt_khong_chon_hoc_vien_thi_thay_ca_nhom_con_hoc_vien_chi_thay_minh()
    {
        var id = await TaoTuThuHai(_pt, _hocVien, _hocVien2);
        await GuiDuoc(_hocVien, id, NoiDung(Dong(id, LoaiNhiemVu.bua_an), "da_an"), GioVietNam(ThuHai, 7));
        var bayGio = GioVietNam(ThuHai, 18);

        var caNhom = await LichSu(_pt, id, bayGio);
        var motNguoi = await LichSu(_pt, id, bayGio, $"?hoc_vien_id={_hocVien2}");
        var cuaToi = await LichSu(_hocVien, id, bayGio);

        Assert.Equal(["0 bua_an bo_lo", "0 bua_an cho_kiem_tra"], TomTat(caNhom).Order());
        Assert.Equal(["0 bua_an bo_lo"], TomTat(motNguoi));
        Assert.Equal(["0 bua_an cho_kiem_tra"], TomTat(cuaToi));
        Assert.Equal(
            HttpStatusCode.Forbidden, (await GoiLichSu(_hocVien, id, bayGio, $"?hoc_vien_id={_hocVien2}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await GoiLichSu(Guid.CreateVersion7(), id, bayGio)).StatusCode);

        DoiTrangThaiLoTrinh(id, TrangThaiLoTrinh.that_bai);
        Assert.Equal(2, Dongs(await LichSu(_pt, id, bayGio)).Count);
        Assert.Single(Dongs(await LichSu(_hocVien, id, bayGio)));
    }
}
