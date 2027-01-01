using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.TestHost;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.IntegrationTests;

/// <summary>Lịch tập: các buổi tập của mọi lộ trình mình tạo (giao cho học viên hoặc tự tạo), theo khoảng ngày (màn Lịch tập).</summary>
public sealed partial class LoTrinhTests
{
    private Task<HttpResponseMessage> GoiLichTap(Guid nguoi, DateOnly tu, DateOnly den, DateTimeOffset? bayGio = null) =>
        GuiLuc(
            nguoi,
            bayGio ?? GioVietNam(ThuHai, 8),
            c => c.GetAsync($"{LoTrinh}/lich-tap?tu={tu:yyyy-MM-dd}&den={den:yyyy-MM-dd}"));

    private async Task<JsonElement[]> LichTap(Guid nguoi, DateOnly tu, DateOnly den, DateTimeOffset? bayGio = null)
    {
        var response = await GoiLichTap(nguoi, tu, den, bayGio);
        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        var json = await response.Content.ReadFromJsonAsync<JsonElement>();
        return json.GetProperty("buoi").EnumerateArray().ToArray();
    }

    [Fact]
    public async Task Lich_tap_tra_buoi_cua_lo_trinh_PT_quan_ly_trong_khoang_ngay()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);

        var buoi = await LichTap(_pt, ThuHai, ThuHai.AddDays(6));

        var mot = Assert.Single(buoi);
        Assert.Equal(ThuHai.ToString("yyyy-MM-dd"), Chu(mot, "ngay"));
        Assert.Equal(id, mot.GetProperty("lo_trinh_id").GetGuid());
        Assert.Equal(Dong(id, LoaiNhiemVu.buoi_tap), mot.GetProperty("dong_id").GetGuid());
        Assert.Equal("Upper A", Chu(mot, "ten_buoi"));
        Assert.Equal("Ngực", Chu(mot, "nhom_co"));
        Assert.Equal(("17:30", "18:30", 60), (Chu(mot, "gio_bat_dau"), Chu(mot, "gio_ket_thuc"), mot.GetProperty("thoi_luong_phut").GetInt32()));
        var bai = Assert.Single(mot.GetProperty("bai_tap").EnumerateArray());
        Assert.Equal(("Đẩy ngực", 4, "8-10 rep"), (Chu(bai, "ten"), bai.GetProperty("so_set").GetInt32(), Chu(bai, "so_lan")));
        Assert.Equal("don", Chu(mot, "loai_lo_trinh"));
        Assert.Equal("dang_hoat_dong", Chu(mot, "trang_thai_lo_trinh"));
        Assert.Equal([_hocVien], mot.GetProperty("hoc_vien").EnumerateArray().Select(h => h.GetProperty("tai_khoan_id").GetGuid()));
    }

    [Fact]
    public async Task Lich_tap_gom_lo_trinh_tu_tao_va_khong_lo_buoi_cua_nguoi_khac()
    {
        await TaoTuThuHai(_pt, _hocVien);
        var tuTao = Body(_hocVien2);
        tuTao["ngay_bat_dau"] = ThuHai.ToString("yyyy-MM-dd");
        var tuTaoId = (await Tao(_hocVien2, tuTao)).GetProperty("id").GetGuid();

        Assert.Empty(await LichTap(_hocVien, ThuHai, ThuHai.AddDays(6)));
        var cuaHocVien2 = Assert.Single(await LichTap(_hocVien2, ThuHai, ThuHai.AddDays(6)));
        Assert.Equal(tuTaoId, cuaHocVien2.GetProperty("lo_trinh_id").GetGuid());
        var cuaPt = Assert.Single(await LichTap(_pt, ThuHai, ThuHai.AddDays(6)));
        Assert.NotEqual(tuTaoId, cuaPt.GetProperty("lo_trinh_id").GetGuid());
    }

    [Fact]
    public async Task Lich_tap_chi_lay_buoi_trong_khoang_ngay_va_ngay_trong_thi_rong()
    {
        await TaoTuThuHai(_pt, _hocVien);

        Assert.Empty(await LichTap(_pt, ThuHai.AddDays(1), ThuHai.AddDays(6)));
        Assert.Empty(await LichTap(_pt, ThuHai.AddDays(-30), ThuHai.AddDays(-1)));
        // Hai tuần của lộ trình mẫu đều rơi vào Thứ Hai: tuần 1 và tuần 2.
        Assert.Equal(
            [ThuHai.ToString("yyyy-MM-dd"), ThuHai.AddDays(7).ToString("yyyy-MM-dd")],
            (await LichTap(_pt, ThuHai, ThuHai.AddDays(13))).Select(b => Chu(b, "ngay")));
    }

    [Fact]
    public async Task Lich_tap_gop_nhieu_lo_trinh_xep_theo_ngay_roi_gio_va_nhom_co_du_hoc_vien()
    {
        var don = await TaoTuThuHai(_pt, _hocVien);
        var nhom = await TaoTuThuHai(_pt, _hocVien2, _hocVien);
        var dongNhom = CacDong(nhom).Where(d => d.loai_nhiem_vu == LoaiNhiemVu.buoi_tap).ToList();
        foreach (var dong in dongNhom)
        {
            dong.gio_du_kien = new TimeOnly(7, 0);
            Bang<lich_nhiem_vu>().TryReplace(dong);
        }

        var buoi = (await LichTap(_pt, ThuHai, ThuHai.AddDays(6))).ToList();

        Assert.Equal([nhom, don], buoi.Select(b => b.GetProperty("lo_trinh_id").GetGuid()));
        Assert.Equal(["07:00", "17:30"], buoi.Select(b => Chu(b, "gio_bat_dau")));
        Assert.Equal(("nhom", 2), (Chu(buoi[0], "loai_lo_trinh"), buoi[0].GetProperty("hoc_vien").GetArrayLength()));
    }

    [Fact]
    public async Task Lich_tap_lo_trinh_dong_som_chi_hien_den_het_ngay_dong_con_lo_trinh_da_xong_van_hien()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var loTrinh = Bang<lo_trinh>().Find(id)!;
        loTrinh.trang_thai = TrangThaiLoTrinh.hoan_thanh;
        loTrinh.ngay_dong = GioVietNam(ThuHai.AddDays(3), 10).UtcDateTime;
        Bang<lo_trinh>().TryReplace(loTrinh);

        var truocKhiDong = await LichTap(_pt, ThuHai, ThuHai.AddDays(13));

        var mot = Assert.Single(truocKhiDong);
        Assert.Equal((ThuHai.ToString("yyyy-MM-dd"), "hoan_thanh"), (Chu(mot, "ngay"), Chu(mot, "trang_thai_lo_trinh")));

        // Buổi rơi đúng vào ngày đóng vẫn còn.
        var dong = CacDong(id).Single(d => d.loai_nhiem_vu == LoaiNhiemVu.buoi_tap && d.tuan == 1);
        dong.cac_thu_trong_tuan = [4];
        Bang<lich_nhiem_vu>().TryReplace(dong);
        Assert.Contains(
            ThuHai.AddDays(3).ToString("yyyy-MM-dd"),
            (await LichTap(_pt, ThuHai, ThuHai.AddDays(13))).Select(b => Chu(b, "ngay")));
    }

    [Fact]
    public async Task Lich_tap_ve_buoi_thieu_thoi_luong_dai_60_phut_va_khong_qua_24_gio()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var dong = CacDong(id).First(d => d.loai_nhiem_vu == LoaiNhiemVu.buoi_tap && d.tuan == 1);

        dong.chi_tiet = JsonSerializer.Serialize(new { nhom_co = "Ngực", bai_tap = Array.Empty<object>() });
        Bang<lich_nhiem_vu>().TryReplace(dong);
        var macDinh = Assert.Single(await LichTap(_pt, ThuHai, ThuHai.AddDays(6)));
        Assert.Equal(("17:30", "18:30", 60), (Chu(macDinh, "gio_bat_dau"), Chu(macDinh, "gio_ket_thuc"), macDinh.GetProperty("thoi_luong_phut").GetInt32()));

        dong.chi_tiet = JsonSerializer.Serialize(new { thoi_luong_phut = 90, bai_tap = Array.Empty<object>() });
        Bang<lich_nhiem_vu>().TryReplace(dong);
        Assert.Equal("19:00", Chu(Assert.Single(await LichTap(_pt, ThuHai, ThuHai.AddDays(6))), "gio_ket_thuc"));

        dong.gio_du_kien = new TimeOnly(23, 30);
        Bang<lich_nhiem_vu>().TryReplace(dong);
        var muon = Assert.Single(await LichTap(_pt, ThuHai, ThuHai.AddDays(6)));
        Assert.Equal(("23:30", "24:00"), (Chu(muon, "gio_bat_dau"), Chu(muon, "gio_ket_thuc")));
    }

    [Theory]
    [InlineData("2026-12-14", "2026-12-13")]
    [InlineData("2026-12-01", "2027-01-12")]
    [InlineData("14/12/2026", "2026-12-20")]
    [InlineData("", "2026-12-20")]
    [InlineData("2026-12-14", "")]
    public async Task Lich_tap_khoang_ngay_sai_thi_400(string tu, string den)
    {
        var response = await GuiLuc(
            _pt, GioVietNam(ThuHai, 8), c => c.GetAsync($"{LoTrinh}/lich-tap?tu={tu}&den={den}"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Lich_tap_khoang_dung_42_ngay_thi_duoc_va_43_ngay_thi_400()
    {
        await TaoTuThuHai(_pt, _hocVien);

        Assert.Single(await LichTap(_pt, ThuHai.AddDays(-35), ThuHai.AddDays(6)), b => Chu(b, "ngay") == ThuHai.ToString("yyyy-MM-dd"));
        Assert.Equal(
            HttpStatusCode.BadRequest,
            (await GoiLichTap(_pt, ThuHai.AddDays(-36), ThuHai.AddDays(6))).StatusCode);
    }

    [Fact]
    public async Task Lich_tap_can_dang_nhap()
    {
        var response = await _app.GetTestClient().GetAsync($"{LoTrinh}/lich-tap?tu={ThuHai:yyyy-MM-dd}&den={ThuHai.AddDays(6):yyyy-MM-dd}");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
