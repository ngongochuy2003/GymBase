using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.TestDoubles;

namespace GymBase.IntegrationTests;

/// <summary>"Hoạt động gần đây" của người quản lý lộ trình: `GET /lo-trinh/{id}/hoat-dong`.</summary>
public sealed partial class LoTrinhTests
{
    private Task<HttpResponseMessage> GoiHoatDong(Guid nguoi, Guid loTrinhId, string truyVan = "")
    {
        Lay<DongHoThu>().CoDinh = null;
        return Client(nguoi).GetAsync($"{LoTrinh}/{loTrinhId}/hoat-dong{truyVan}");
    }

    private async Task<JsonElement> HoatDong(Guid nguoi, Guid loTrinhId, string truyVan = "")
    {
        var response = await GoiHoatDong(nguoi, loTrinhId, truyVan);
        Assert.True(response.StatusCode == HttpStatusCode.OK, await response.Content.ReadAsStringAsync());
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private static string[] LoaiHoatDong(JsonElement trang) =>
        trang.GetProperty("data").EnumerateArray().Select(h => Chu(h, "loai")!).ToArray();

    [Fact]
    public async Task Hoat_dong_gom_tham_gia_check_in_danh_gia_va_dong_xep_moi_truoc()
    {
        var (id, checkIn, _) = await CoCheckInChoDuyet();
        await DanhGia(_pt, checkIn, "dat");
        await Dong(_pt, id, "hoan_thanh", "Đã đạt mục tiêu");

        var trang = await HoatDong(_pt, id);

        Assert.Equal(4, trang.GetProperty("meta").GetProperty("total").GetInt32());
        Assert.Equal(["check_in", "danh_gia", "dong", "tham_gia"], LoaiHoatDong(trang).Order().ToArray());
        var luc = trang.GetProperty("data").EnumerateArray().Select(h => h.GetProperty("luc").GetDateTime()).ToList();
        Assert.Equal(luc.OrderByDescending(l => l), luc);
        var theoLoai = trang.GetProperty("data").EnumerateArray().ToDictionary(h => Chu(h, "loai")!);
        Assert.Equal("Minh Quân đã tham gia lộ trình.", Chu(theoLoai["tham_gia"], "noi_dung"));
        Assert.Equal("Minh Quân đã check-in \"Bữa sáng\".", Chu(theoLoai["check_in"], "noi_dung"));
        Assert.Equal(_hocVien, theoLoai["check_in"].GetProperty("nguoi").GetProperty("tai_khoan_id").GetGuid());
        Assert.Contains("đã duyệt", Chu(theoLoai["danh_gia"], "noi_dung"));
        Assert.Equal(_pt, theoLoai["danh_gia"].GetProperty("nguoi").GetProperty("tai_khoan_id").GetGuid());
        Assert.Contains("hoàn thành", Chu(theoLoai["dong"], "noi_dung"));
    }

    [Fact]
    public async Task Hoat_dong_co_loi_moi_bi_tu_choi_va_phan_trang()
    {
        var body = Body(_hocVien, _hocVien2);
        body["ngay_bat_dau"] = ThuHai.ToString("yyyy-MM-dd");
        var id = (await Tao(_pt, body)).GetProperty("id").GetGuid();
        await TraLoi(_hocVien, id, "tham-gia");
        await TraLoi(_hocVien2, id, "tu-choi");

        var trang = await HoatDong(_pt, id, "?page=1&page_size=1");

        Assert.Equal(2, trang.GetProperty("meta").GetProperty("total").GetInt32());
        Assert.Single(trang.GetProperty("data").EnumerateArray());
        var tatCa = await HoatDong(_pt, id);
        Assert.Equal(["tham_gia", "tu_choi"], LoaiHoatDong(tatCa).Order().ToArray());
    }

    [Fact]
    public async Task Hoat_dong_khong_lo_ghi_chu_anh_va_so_do_rieng_tu()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        await GuiDuoc(
            _hocVien, id, NoiDung(Dong(id, LoaiNhiemVu.bua_an), "da_an", "Bí mật của tôi"), GioVietNam(ThuHai, 7));
        var chiSo = Dong(id, LoaiNhiemVu.can_nang);
        await GuiLuc(_hocVien, GioVietNam(ThuHai, 7, 30),
            c => c.PutAsJsonAsync($"{LoTrinh}/{id}/chi-so/{chiSo}", new { can_nang_kg = 61.5, ghi_chu = "Riêng tư" }));

        var json = (await HoatDong(_pt, id)).GetRawText();

        Assert.DoesNotContain("Bí mật", json);
        Assert.DoesNotContain("Riêng tư", json);
        Assert.DoesNotContain("61.5", json);
        Assert.DoesNotContain("61,5", json);
    }

    [Fact]
    public async Task Chi_nguoi_quan_ly_xem_hoat_dong_va_lo_trinh_khong_co_thi_404()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);

        Assert.Equal(HttpStatusCode.Forbidden, (await GoiHoatDong(_hocVien, id)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await GoiHoatDong(_hocVien2, id)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await GoiHoatDong(_pt, Guid.CreateVersion7())).StatusCode);
    }

    [Fact]
    public async Task Lo_trinh_tu_tao_chua_co_gi_thi_hoat_dong_trong_va_tu_hoan_thanh_van_co_dong()
    {
        var id = await TaoTuThuHai(_hocVien, _hocVien);

        var trang = await HoatDong(_hocVien, id);

        Assert.Empty(trang.GetProperty("data").EnumerateArray());
        await Dong(_hocVien, id);
        Assert.Equal(["dong"], LoaiHoatDong(await HoatDong(_hocVien, id)));
    }
}
