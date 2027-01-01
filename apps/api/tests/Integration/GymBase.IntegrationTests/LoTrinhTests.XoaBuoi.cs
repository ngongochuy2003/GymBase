using System.Net;
using System.Text.Json;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.IntegrationTests;

/// <summary>PT xóa một buổi tập từ lịch tập: chỉ buổi từ ngày mai của lộ trình đang chạy mình quản lý.</summary>
public sealed partial class LoTrinhTests
{
    private static DateTimeOffset SangThuHai => GioVietNam(ThuHai, 8);

    private Task<HttpResponseMessage> XoaBuoi(
        Guid nguoi, Guid loTrinhId, Guid dongId, int phienBan, DateTimeOffset? bayGio = null) =>
        GuiLuc(
            nguoi,
            bayGio ?? SangThuHai,
            c => c.DeleteAsync($"{LoTrinh}/{loTrinhId}/buoi-tap/{dongId}?phien_ban={phienBan}"));

    private async Task<JsonElement> BuoiLichTap(Guid nguoi, DateOnly ngay)
    {
        var buoi = await LichTap(nguoi, ngay, ngay);
        return Assert.Single(buoi);
    }

    [Fact]
    public async Task Xoa_buoi_tu_ngay_mai_thi_buoi_bien_mat_khoi_lich_va_ke_hoach_cac_buoi_khac_giu_nguyen()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var ngayXoa = ThuHai.AddDays(7);
        var buoi = await BuoiLichTap(_pt, ngayXoa);

        var response = await XoaBuoi(
            _pt, id, buoi.GetProperty("dong_id").GetGuid(), buoi.GetProperty("phien_ban").GetInt32());

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Empty(await LichTap(_pt, ngayXoa, ngayXoa));
        Assert.Equal(
            [ThuHai.ToString("yyyy-MM-dd")],
            (await LichTap(_pt, ThuHai, ThuHai.AddDays(13))).Select(b => Chu(b, "ngay")));
        Assert.Equal(2, Bang<lo_trinh>().Find(id)!.phien_ban);
    }

    [Fact]
    public async Task Buoi_cua_lo_trinh_tu_tao_chi_chu_lo_trinh_xoa_duoc()
    {
        var id = await TaoTuThuHai(_hocVien2, _hocVien2);
        var buoi = await BuoiLichTap(_hocVien2, ThuHai.AddDays(7));
        var dongId = buoi.GetProperty("dong_id").GetGuid();
        var phienBan = buoi.GetProperty("phien_ban").GetInt32();

        Assert.Equal(HttpStatusCode.Forbidden, (await XoaBuoi(_pt, id, dongId, phienBan)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await XoaBuoi(_hocVien2, id, dongId, phienBan)).StatusCode);
        Assert.Empty(await LichTap(_hocVien2, ThuHai.AddDays(7), ThuHai.AddDays(7)));
    }

    [Fact]
    public async Task Xoa_buoi_hom_nay_thi_tu_choi_va_khong_doi_du_lieu()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var buoi = await BuoiLichTap(_pt, ThuHai);

        var response = await XoaBuoi(_pt, id, buoi.GetProperty("dong_id").GetGuid(), buoi.GetProperty("phien_ban").GetInt32());

        Assert.False(response.IsSuccessStatusCode);
        Assert.Equal(1, Bang<lo_trinh>().Find(id)!.phien_ban);
        Assert.Single(await LichTap(_pt, ThuHai, ThuHai));
    }

    [Fact]
    public async Task Xoa_buoi_qua_khu_thi_tu_choi()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var buoi = await BuoiLichTap(_pt, ThuHai);

        var response = await XoaBuoi(
            _pt, id, buoi.GetProperty("dong_id").GetGuid(), buoi.GetProperty("phien_ban").GetInt32(), GioVietNam(ThuHai.AddDays(2), 8));

        Assert.False(response.IsSuccessStatusCode);
        Assert.Single(await LichTap(_pt, ThuHai, ThuHai));
    }

    [Fact]
    public async Task Xoa_buoi_cua_lo_trinh_da_dong_thi_422_ROADMAP_CLOSED()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var buoi = await BuoiLichTap(_pt, ThuHai.AddDays(7));
        var loTrinh = Bang<lo_trinh>().Find(id)!;
        loTrinh.trang_thai = TrangThaiLoTrinh.hoan_thanh;
        Bang<lo_trinh>().TryReplace(loTrinh);

        var response = await XoaBuoi(_pt, id, buoi.GetProperty("dong_id").GetGuid(), buoi.GetProperty("phien_ban").GetInt32());

        Assert.Equal("ROADMAP_CLOSED", (await Loi(response)).Item2);
        Assert.Single(await LichTap(_pt, ThuHai.AddDays(7), ThuHai.AddDays(7)));
    }

    [Fact]
    public async Task Xoa_buoi_cua_PT_khac_thi_403_va_buoi_khong_thuoc_lo_trinh_thi_404()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var buoi = await BuoiLichTap(_pt, ThuHai.AddDays(7));
        var dongId = buoi.GetProperty("dong_id").GetGuid();

        Assert.Equal(HttpStatusCode.Forbidden, (await XoaBuoi(_hocVien, id, dongId, 1)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await XoaBuoi(_pt, id, Guid.NewGuid(), 1)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await XoaBuoi(_pt, id, Dong(id, LoaiNhiemVu.bua_an), 1)).StatusCode);
        Assert.Single(await LichTap(_pt, ThuHai.AddDays(7), ThuHai.AddDays(7)));
    }

    [Fact]
    public async Task Lech_phien_ban_thi_409_va_khong_doi_du_lieu()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var buoi = await BuoiLichTap(_pt, ThuHai.AddDays(7));

        var response = await XoaBuoi(_pt, id, buoi.GetProperty("dong_id").GetGuid(), 5);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Single(await LichTap(_pt, ThuHai.AddDays(7), ThuHai.AddDays(7)));
        Assert.Equal(1, Bang<lo_trinh>().Find(id)!.phien_ban);
    }

    [Fact]
    public async Task Xoa_buoi_da_xoa_thi_404_va_xoa_hai_buoi_lien_tiep_phai_dung_phien_ban_moi()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var buoi = await BuoiLichTap(_pt, ThuHai.AddDays(7));
        var dongId = buoi.GetProperty("dong_id").GetGuid();
        await XoaBuoi(_pt, id, dongId, 1);

        Assert.Equal(HttpStatusCode.NotFound, (await XoaBuoi(_pt, id, dongId, 2)).StatusCode);
    }

    [Fact]
    public async Task Xoa_buoi_bao_hoc_vien_mot_thong_bao_moi_ngay()
    {
        var body = Body(_hocVien);
        body["ngay_bat_dau"] = ThuHai.ToString("yyyy-MM-dd");
        var id = (await Tao(_pt, body)).GetProperty("id").GetGuid();
        await TraLoi(_hocVien, id, "tham-gia");
        var homTruoc = GioVietNam(ThuHai.AddDays(-1), 8);
        var cacBuoi = await LichTap(_pt, ThuHai, ThuHai.AddDays(13), homTruoc);
        Assert.Equal(2, cacBuoi.Length);

        await XoaBuoi(_pt, id, cacBuoi[0].GetProperty("dong_id").GetGuid(), 1, homTruoc);
        await XoaBuoi(_pt, id, cacBuoi[1].GetProperty("dong_id").GetGuid(), 2, homTruoc);

        var thongBao = Assert.Single(ThongBaoSua(_hocVien));
        Assert.Equal(id, thongBao.doi_tuong_id);
        Assert.Empty(ThongBaoSua(_pt));
        Assert.Empty(await LichTap(_pt, ThuHai, ThuHai.AddDays(13), homTruoc));
    }
}
