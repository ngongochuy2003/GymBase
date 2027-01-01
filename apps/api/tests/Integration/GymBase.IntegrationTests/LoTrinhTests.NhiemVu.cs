using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.TestDoubles;

namespace GymBase.IntegrationTests;

/// <summary>
/// Nhiệm vụ theo ngày: <c>GET /lo-trinh/{id}/nhiem-vu</c>. Lộ trình trong các test bắt đầu một Thứ Hai sắp tới: cân nặng,
/// ảnh cơ thể và bữa sáng lúc 07:00, buổi tập lúc 17:30.
/// </summary>
public sealed partial class LoTrinhTests
{
    private static readonly DateOnly ThuHai = HomNay.AddDays(8 - ((int)HomNay.DayOfWeek + 6) % 7 - 1);

    private static DateTimeOffset GioVietNam(DateOnly ngay, int gio, int phut = 0) =>
        new(ngay.ToDateTime(new TimeOnly(gio, phut)), TimeSpan.FromHours(7));

    private async Task<Guid> TaoTuThuHai(Guid nguoiTao, params Guid[] hocVien)
    {
        var body = Body(hocVien);
        body["ngay_bat_dau"] = ThuHai.ToString("yyyy-MM-dd");
        var id = (await Tao(nguoiTao, body)).GetProperty("id").GetGuid();
        foreach (var nguoi in hocVien.Where(h => h != nguoiTao))
        {
            // Test cần nhiều lộ trình chạy cùng lúc cho một học viên, điều mà API cấm: ghi thẳng vào bảng.
            if ((await TraLoi(nguoi, id, "tham-gia")).Code == "ROADMAP_ALREADY_ACTIVE")
            {
                var thanhVien = ThanhVienCua(id, nguoi);
                thanhVien.trang_thai = TrangThaiThanhVien.tham_gia;
                thanhVien.ngay_phan_hoi = thanhVien.ngay_bat_dau = DateTime.UtcNow;
                Bang<lo_trinh_thanh_vien>().TryReplace(thanhVien);
            }
        }

        return id;
    }

    // Client dựng trước khi chỉnh đồng hồ để access token cấp theo giờ thật.
    private async Task<HttpResponseMessage> GoiNhiemVu(Guid nguoi, Guid loTrinhId, DateTimeOffset bayGio, string truyVan = "")
    {
        Lay<DongHoThu>().CoDinh = null;
        var client = Client(nguoi);
        Lay<DongHoThu>().CoDinh = bayGio;
        return await client.GetAsync($"{LoTrinh}/{loTrinhId}/nhiem-vu{truyVan}");
    }

    private async Task<JsonElement[]> CacNgay(Guid nguoi, Guid loTrinhId, DateTimeOffset bayGio, string truyVan = "")
    {
        var response = await GoiNhiemVu(nguoi, loTrinhId, bayGio, truyVan);
        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        var json = await response.Content.ReadFromJsonAsync<JsonElement>();
        return json.GetProperty("cac_ngay").EnumerateArray().ToArray();
    }

    private async Task<Dictionary<string, JsonElement>> NhiemVuTheoLoai(Guid nguoi, Guid loTrinhId, DateTimeOffset bayGio) =>
        (await CacNgay(nguoi, loTrinhId, bayGio)).Single().GetProperty("nhiem_vu").EnumerateArray()
            .ToDictionary(n => n.GetProperty("loai").GetString()!);

    private static string? Chu(JsonElement e, string ten) => e.GetProperty(ten).GetString();

    private void GuiCheckIn(Guid loTrinhId, Guid hocVienId, Guid dongLichId, KetQuaCheckIn ketQua) =>
        Bang<nhat_ky_hoat_dong>().TryAdd(new nhat_ky_hoat_dong
        {
            lo_trinh_thanh_vien_id = ThanhVienCua(loTrinhId, hocVienId).Id,
            lich_nhiem_vu_id = dongLichId,
            hoc_vien_id = hocVienId,
            ngay_hoat_dong = ThuHai,
            trang_thai = TrangThaiNhatKy.cho_kiem_tra,
            ket_qua = ketQua,
        });

    [Fact]
    public async Task Nhiem_vu_hom_nay_co_gio_khung_va_trang_thai_theo_gio_viet_nam()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);

        var nhiemVu = await NhiemVuTheoLoai(_hocVien, id, GioVietNam(ThuHai, 7));

        Assert.Equal(["anh_co_the", "bua_an", "buoi_tap", "can_nang"], nhiemVu.Keys.Order());
        var an = nhiemVu["bua_an"];
        Assert.Equal("Bữa sáng", Chu(an, "tieu_de"));
        Assert.Equal("07:00", Chu(an, "gio"));
        Assert.Equal("06:45", Chu(an, "mo_tu"));
        Assert.Equal("17:30", Chu(an, "dong_luc"));
        Assert.Equal("trong_khung", Chu(an, "trang_thai"));
        Assert.Equal("Yến mạch", Chu(an, "mo_ta"));
        Assert.Equal(550, an.GetProperty("kcal").GetInt32());
        var tap = nhiemVu["buoi_tap"];
        Assert.Equal("chua_toi_khung", Chu(tap, "trang_thai"));
        Assert.Equal("Ngực", Chu(tap, "nhom_co"));
        Assert.Equal(60, tap.GetProperty("thoi_luong_phut").GetInt32());
        Assert.Equal(1, tap.GetProperty("so_bai_tap").GetInt32());
        Assert.Equal("trong_khung", Chu(nhiemVu["can_nang"], "trang_thai"));
        // Học viên không thấy trạng thái của người khác.
        Assert.Equal(JsonValueKind.Null, an.GetProperty("thanh_vien_ids").ValueKind);
        Assert.Equal(JsonValueKind.Null, an.GetProperty("da_lam_ids").ValueKind);
    }

    [Fact]
    public async Task Qua_khung_ma_chua_gui_thi_bo_lo_va_da_gui_thi_theo_check_in()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var truoc = await NhiemVuTheoLoai(_hocVien, id, GioVietNam(ThuHai, 18));
        Assert.Equal("bo_lo", Chu(truoc["bua_an"], "trang_thai"));
        Assert.Equal("trong_khung", Chu(truoc["buoi_tap"], "trang_thai"));

        GuiCheckIn(id, _hocVien, truoc["bua_an"].GetProperty("id").GetGuid(), KetQuaCheckIn.bo_bua);
        Lay<InMemoryChiSoCoTheStore>().Add(new chi_so_co_the
        {
            hoc_vien_id = _hocVien,
            lo_trinh_thanh_vien_id = ThanhVienCua(id, _hocVien).Id,
            lich_nhiem_vu_id = truoc["can_nang"].GetProperty("id").GetGuid(),
            ngay_do = GioVietNam(ThuHai, 8).UtcDateTime,
        });
        var sau = await NhiemVuTheoLoai(_hocVien, id, GioVietNam(ThuHai, 18));

        Assert.Equal("da_gui", Chu(sau["bua_an"], "trang_thai"));
        Assert.Equal("bo_bua", Chu(sau["bua_an"], "ket_qua"));
        Assert.Equal("da_ghi", Chu(sau["can_nang"], "trang_thai"));
    }

    [Fact]
    public async Task Nguoi_vao_muon_khong_co_nhiem_vu_truoc_luc_chap_nhan()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var thanhVien = ThanhVienCua(id, _hocVien);
        thanhVien.ngay_bat_dau = GioVietNam(ThuHai.AddDays(1), 18).UtcDateTime;
        Bang<lo_trinh_thanh_vien>().TryReplace(thanhVien);

        var ngay = await CacNgay(
            _hocVien, id, GioVietNam(ThuHai.AddDays(2), 7), $"?tu_ngay={ThuHai:yyyy-MM-dd}&so_ngay=3");

        Assert.Equal(
            [ThuHai.ToString("yyyy-MM-dd"), ThuHai.AddDays(1).ToString("yyyy-MM-dd"), ThuHai.AddDays(2).ToString("yyyy-MM-dd")],
            ngay.Select(n => Chu(n, "ngay")));
        Assert.Empty(ngay[0].GetProperty("nhiem_vu").EnumerateArray());
        // Chấp nhận lúc 18:00 Thứ Ba: ngày đó chỉ có bữa sáng, khung còn mở tới 23:59 nên vẫn tính.
        Assert.Equal(["bua_an"], Chuoi(ngay[1].GetProperty("nhiem_vu"), "loai"));
        Assert.Equal(["bua_an"], Chuoi(ngay[2].GetProperty("nhiem_vu"), "loai"));
    }

    [Fact]
    public async Task Chi_thanh_vien_dang_tham_gia_hoac_nguoi_quan_ly_xem_duoc_nhiem_vu()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var choTraLoi = await TaoId(_pt, _hocVien2);
        var bayGio = GioVietNam(ThuHai, 7);

        async Task<HttpStatusCode> Thu(Guid nguoi, Guid loTrinhId) =>
            (await GoiNhiemVu(nguoi, loTrinhId, DateTimeOffset.UtcNow)).StatusCode;

        Assert.Equal(HttpStatusCode.Forbidden, await Thu(_hocVien2, id));
        Assert.Equal(HttpStatusCode.Forbidden, await Thu(_hocVien2, choTraLoi));
        Assert.Equal(HttpStatusCode.NotFound, await Thu(_pt, Guid.CreateVersion7()));
        Assert.Equal(HttpStatusCode.OK, await Thu(_pt, id));
        Assert.Equal(HttpStatusCode.OK, await Thu(_hocVien, id));
        Assert.NotEmpty(await CacNgay(_hocVien, id, bayGio));
    }

    [Theory]
    [InlineData("?so_ngay=0")]
    [InlineData("?so_ngay=32")]
    [InlineData("?tu_ngay=hom-nay")]
    public async Task Tham_so_ngay_sai_thi_400(string truyVan)
    {
        var id = await TaoTuThuHai(_pt, _hocVien);

        var response = await GoiNhiemVu(_hocVien, id, GioVietNam(ThuHai, 7), truyVan);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Pt_thay_viec_chung_cua_nhom_va_ai_da_check_in()
    {
        var id = await TaoTuThuHai(_pt, _hocVien, _hocVien2);
        var truoc = await NhiemVuTheoLoai(_pt, id, GioVietNam(ThuHai, 7));
        GuiCheckIn(id, _hocVien, truoc["bua_an"].GetProperty("id").GetGuid(), KetQuaCheckIn.da_an);

        var nhiemVu = await NhiemVuTheoLoai(_pt, id, GioVietNam(ThuHai, 18));

        var an = nhiemVu["bua_an"];
        // Trạng thái theo khung giờ chung, không theo một người.
        Assert.Equal("bo_lo", Chu(an, "trang_thai"));
        Assert.Equal(new[] { _hocVien, _hocVien2 }.Order(), Guids(an, "thanh_vien_ids").Order());
        Assert.Equal([_hocVien], Guids(an, "da_lam_ids"));
        Assert.Empty(Guids(nhiemVu["buoi_tap"], "da_lam_ids"));
    }

    [Fact]
    public async Task Pt_khong_tinh_nguoi_chua_tham_gia_va_nguoi_vao_sau_khi_dong_khung()
    {
        var body = Body(_hocVien, _hocVien2);
        body["ngay_bat_dau"] = ThuHai.ToString("yyyy-MM-dd");
        var id = (await Tao(_pt, body)).GetProperty("id").GetGuid();
        await TraLoi(_hocVien, id, "tham-gia");
        var thanhVien = ThanhVienCua(id, _hocVien);
        thanhVien.ngay_bat_dau = GioVietNam(ThuHai, 18).UtcDateTime;
        Bang<lo_trinh_thanh_vien>().TryReplace(thanhVien);

        var nhiemVu = await NhiemVuTheoLoai(_pt, id, GioVietNam(ThuHai, 19));

        Assert.Empty(Guids(nhiemVu["bua_an"], "thanh_vien_ids"));
        Assert.Equal([_hocVien], Guids(nhiemVu["buoi_tap"], "thanh_vien_ids"));
    }

    [Fact]
    public async Task Lo_trinh_tu_tao_co_ca_trang_thai_cua_minh_lan_cua_nhom()
    {
        var id = await TaoTuThuHai(_hocVien, _hocVien);

        var an = (await NhiemVuTheoLoai(_hocVien, id, GioVietNam(ThuHai, 7)))["bua_an"];

        Assert.Equal("trong_khung", Chu(an, "trang_thai"));
        Assert.Equal([_hocVien], Guids(an, "thanh_vien_ids"));
    }

    private static Guid[] Guids(JsonElement e, string ten) =>
        e.GetProperty(ten).EnumerateArray().Select(x => x.GetGuid()).ToArray();

    [Theory]
    [InlineData("nhiem-vu?tu_ngay=9999-12-31&so_ngay=31")]
    [InlineData("nhiem-vu?tu_ngay=0001-01-01")]
    [InlineData("quan-ly?thang=9999-12")]
    [InlineData("quan-ly?thang=0001-01")]
    [InlineData("lich-tap?tu=9999-12-01&den=9999-12-31")]
    public async Task Ngay_cuc_han_tra_400(string duong)
    {
        var id = await TaoTuThuHai(_pt, _hocVien);

        var response = await Client(_pt).GetAsync(duong.StartsWith("nhiem-vu", StringComparison.Ordinal)
            ? $"{LoTrinh}/{id}/{duong}"
            : $"{LoTrinh}/{duong}");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("VALIDATION_FAILED", Chu(await response.Content.ReadFromJsonAsync<JsonElement>(), "code"));
    }
}
