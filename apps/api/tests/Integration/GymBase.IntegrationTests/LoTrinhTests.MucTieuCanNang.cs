using System.Net;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.IntegrationTests;

/// <summary>Mục tiêu tăng hoặc giảm có cân nặng đầu và đích, lưu ở dòng thành viên.</summary>
public sealed partial class LoTrinhTests
{
    private Dictionary<string, object?> BodyCanNang(string? chiSo, decimal? batDau, decimal? mucTieu)
    {
        var body = Body(_hocVien);
        // Các bộ số trong file này đều là giảm cân.
        body["muc_tieu"] = "giam_mo";
        body["chi_so_muc_tieu"] = chiSo;
        body["gia_tri_bat_dau"] = batDau;
        body["gia_tri_muc_tieu"] = mucTieu;
        return body;
    }

    [Fact]
    public async Task Tao_voi_can_nang_dau_va_dich_thi_luu_vao_thanh_vien()
    {
        var id = (await Tao(_pt, BodyCanNang("can_nang", 72.5m, 65m))).GetProperty("id").GetGuid();

        var thanhVien = ThanhVienCua(id, _hocVien);

        Assert.Equal(ChiSoMucTieu.can_nang, thanhVien.chi_so_muc_tieu);
        Assert.Equal(72.5m, thanhVien.gia_tri_bat_dau);
        Assert.Equal(65m, thanhVien.gia_tri_muc_tieu);
    }

    [Fact]
    public async Task Tao_khong_gui_can_nang_thi_thanh_vien_khong_co_muc_tieu_chi_so()
    {
        var id = (await Tao(_pt, Body(_hocVien))).GetProperty("id").GetGuid();

        var thanhVien = ThanhVienCua(id, _hocVien);

        Assert.Null(thanhVien.chi_so_muc_tieu);
        Assert.Null(thanhVien.gia_tri_bat_dau);
        Assert.Null(thanhVien.gia_tri_muc_tieu);
    }

    [Theory]
    [InlineData("can_nang", 72.5, null)]
    [InlineData("can_nang", null, 65.0)]
    [InlineData(null, 72.5, 65.0)]
    [InlineData("can_nang", 10.0, 65.0)]
    [InlineData("can_nang", 72.5, 500.0)]
    [InlineData("ty_le_mo", 20.0, 15.0)]
    public async Task Thieu_lech_hoac_ngoai_khoang_thi_400(string? chiSo, double? batDau, double? mucTieu)
    {
        var body = BodyCanNang(chiSo, (decimal?)batDau, (decimal?)mucTieu);

        Assert.Equal(HttpStatusCode.BadRequest, (await ThuTao(_pt, body)).Status);
    }
}
