using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.TestDoubles;

namespace GymBase.IntegrationTests;

/// <summary>Ảnh bìa lúc tạo và nhập nội dung từ một lộ trình đã có (PT-02).</summary>
public sealed partial class LoTrinhTests
{
    private Guid TaoTepCoNoiDung(Guid chu)
    {
        var id = TaoTep(chu);
        Lay<FakeFileStorage>().Objects[Bang<tep_tin>().Find(id)!.s3_key] = ([1, 2, 3], "image/jpeg");
        return id;
    }

    private async Task<(Guid LoTrinhId, Guid AnhBia, Guid AnhMon)> TaoCoAnh()
    {
        var anhBia = TaoTepCoNoiDung(_pt);
        var anhMon = TaoTepCoNoiDung(_pt);
        var body = Body(_hocVien);
        body["anh_bia_tep_tin_id"] = anhBia;
        body["bua_an"] = new[] { new { ten = "Bữa sáng", gio = "07:00", mo_ta = "Yến mạch", kcal = 550, anh_tep_tin_id = anhMon } };
        return ((await Tao(_pt, body)).GetProperty("id").GetGuid(), anhBia, anhMon);
    }

    private Task<HttpResponseMessage> SaoChep(Guid nguoi, Guid id) =>
        Client(nguoi).PostAsync($"{LoTrinh}/{id}/sao-chep", null);

    [Fact]
    public async Task Anh_bia_luc_tao_duoc_gan_vao_lo_trinh()
    {
        var (id, anhBia, _) = await TaoCoAnh();

        Assert.Equal(anhBia, Bang<lo_trinh>().Find(id)!.anh_bia_tep_tin_id);
        Assert.Equal(id, Bang<tep_tin>().Find(anhBia)!.doi_tuong_id);
    }

    [Theory]
    [InlineData(TrangThaiLoTrinh.dang_hoat_dong)]
    [InlineData(TrangThaiLoTrinh.hoan_thanh)]
    [InlineData(TrangThaiLoTrinh.that_bai)]
    public async Task Sao_chep_tra_noi_dung_moi_tuan_voi_anh_chep_rieng(TrangThaiLoTrinh trangThai)
    {
        var (id, anhBia, anhMon) = await TaoCoAnh();
        Bang<lo_trinh>().Find(id)!.trang_thai = trangThai;

        var response = await SaoChep(_pt, id);

        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        var noiDung = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Tăng 10 kg trong 3 tháng", Chu(noiDung, "ten_lo_trinh"));
        Assert.Equal("tang_co", Chu(noiDung, "muc_tieu"));
        Assert.Equal(4, noiDung.GetProperty("so_tuan").GetInt32());
        Assert.Equal(2, noiDung.GetProperty("lich_tap").GetArrayLength());
        Assert.Equal(2, noiDung.GetProperty("can_nang_moi_tuan").GetInt32());
        var biaMoi = noiDung.GetProperty("anh_bia_tep_tin_id").GetGuid();
        var monMoi = noiDung.GetProperty("bua_an")[0].GetProperty("anh_tep_tin_id").GetGuid();
        Assert.NotEqual(anhBia, biaMoi);
        Assert.NotEqual(anhMon, monMoi);
        var banChep = Bang<tep_tin>().Find(biaMoi)!;
        Assert.Equal((TrangThaiTepTin.da_tai_len, _pt), (banChep.trang_thai, banChep.nguoi_tai_len_id));
        Assert.Contains(banChep.s3_key, Lay<FakeFileStorage>().Objects.Keys);
        Assert.Equal(id, Bang<tep_tin>().Find(anhBia)!.doi_tuong_id);

        var body = Body(_hocVien);
        body["anh_bia_tep_tin_id"] = biaMoi;
        await Tao(_pt, body);
    }

    [Fact]
    public async Task Khong_quan_ly_lo_trinh_thi_khong_sao_chep_duoc()
    {
        var (id, _, _) = await TaoCoAnh();
        var soTep = Bang<tep_tin>().All().Count();

        var response = await SaoChep(_hocVien, id);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Equal(soTep, Bang<tep_tin>().All().Count());
    }
}
