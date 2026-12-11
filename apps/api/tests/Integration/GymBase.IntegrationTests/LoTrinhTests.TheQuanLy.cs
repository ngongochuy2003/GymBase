using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.TestDoubles;

namespace GymBase.IntegrationTests;

/// <summary>Nhiệm vụ tiếp theo và cảnh báo quá hạn trên thẻ của `GET /lo-trinh/quan-ly`.</summary>
public sealed partial class LoTrinhTests
{
    private async Task<string?> NhiemVuTrenThe(Guid loTrinhId, DateTimeOffset bayGio)
    {
        var response = await GuiLuc(_pt, bayGio, c => c.GetAsync($"{LoTrinh}/quan-ly"));
        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        var the = (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("data").EnumerateArray()
            .Single(t => t.GetProperty("id").GetGuid() == loTrinhId)
            .GetProperty("nhiem_vu_tiep_theo");
        if (the.ValueKind == JsonValueKind.Null)
        {
            return null;
        }

        var ngay = DateOnly.Parse(Chu(the, "ngay")!).DayNumber - ThuHai.DayNumber;
        var quaHan = the.GetProperty("qua_han").GetBoolean() ? "quá hạn" : "tiếp theo";
        return $"{quaHan}: {Chu(the, "loai")} {Chu(the, "tieu_de")} {ngay} {Chu(the, "gio")}";
    }

    [Fact]
    public async Task The_hien_nhiem_vu_chua_ai_gui_gan_nhat()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);

        Assert.Equal("tiếp theo: bua_an Bữa sáng 0 07:00", await NhiemVuTrenThe(id, GioVietNam(ThuHai, 6)));
        await GuiDuoc(_hocVien, id, NoiDung(Dong(id, LoaiNhiemVu.bua_an), "da_an"), GioVietNam(ThuHai, 8));
        Assert.Equal("tiếp theo: buoi_tap Upper A 0 17:30", await NhiemVuTrenThe(id, GioVietNam(ThuHai, 9)));
    }

    [Fact]
    public async Task The_canh_bao_qua_han_khi_nhiem_vu_den_han_gan_nhat_bi_bo_lo()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var bua = Dong(id, LoaiNhiemVu.bua_an);

        Assert.Equal("quá hạn: bua_an Bữa sáng 0 07:00", await NhiemVuTrenThe(id, GioVietNam(ThuHai, 18)));
        await GuiDuoc(_hocVien, id, NoiDung(bua, "da_an"), GioVietNam(ThuHai.AddDays(1), 7));
        // Đã check-in bữa sáng Thứ Ba nên chuyện bỏ lỡ hôm trước không còn cảnh báo.
        Assert.Equal("tiếp theo: bua_an Bữa sáng 2 07:00", await NhiemVuTrenThe(id, GioVietNam(ThuHai.AddDays(1), 12)));
        Assert.Equal("quá hạn: bua_an Bữa sáng 2 07:00", await NhiemVuTrenThe(id, GioVietNam(ThuHai.AddDays(3), 6)));
    }

    [Fact]
    public async Task Mot_nguoi_trong_nhom_bo_lo_thi_the_canh_bao()
    {
        var id = await TaoTuThuHai(_pt, _hocVien, _hocVien2);
        await GuiDuoc(_hocVien, id, NoiDung(Dong(id, LoaiNhiemVu.bua_an), "da_an"), GioVietNam(ThuHai, 7));

        Assert.Equal("quá hạn: bua_an Bữa sáng 0 07:00", await NhiemVuTrenThe(id, GioVietNam(ThuHai, 18)));
    }

    [Fact]
    public async Task The_khong_co_nhiem_vu_khi_chua_ai_tham_gia_hoac_lo_trinh_da_dong()
    {
        var body = Body(_hocVien);
        body["ngay_bat_dau"] = ThuHai.ToString("yyyy-MM-dd");
        var chuaAi = (await Tao(_pt, body)).GetProperty("id").GetGuid();
        var daDong = await TaoTuThuHai(_pt, _hocVien2);
        DoiTrangThaiLoTrinh(daDong, TrangThaiLoTrinh.hoan_thanh);

        Assert.Null(await NhiemVuTrenThe(chuaAi, GioVietNam(ThuHai, 18)));
        Assert.Null(await NhiemVuTrenThe(daDong, GioVietNam(ThuHai, 18)));
    }
}
