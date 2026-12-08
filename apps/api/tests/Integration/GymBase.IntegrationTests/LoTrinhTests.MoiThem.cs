using System.Net;
using System.Net.Http.Json;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.IntegrationTests;

/// <summary>PT mời thêm học viên vào lộ trình đang hoạt động.</summary>
public sealed partial class LoTrinhTests
{
    private async Task<HttpStatusCode> Moi(Guid nguoi, Guid loTrinhId, Guid hocVien) =>
        (await Client(nguoi).PostAsJsonAsync($"{LoTrinh}/{loTrinhId}/moi", new { hoc_vien_id = hocVien })).StatusCode;

    [Fact]
    public async Task Moi_them_thi_nguoi_moi_cho_chap_nhan_va_lo_trinh_thanh_nhom()
    {
        var id = await TaoId(_pt, _hocVien);

        Assert.Equal(HttpStatusCode.NoContent, await Moi(_pt, id, _hocVien2));

        Assert.Equal(TrangThaiThanhVien.cho_chap_nhan, ThanhVienCua(id, _hocVien2).trang_thai);
        Assert.Equal(LoaiLoTrinh.nhom, Bang<lo_trinh>().Find(id)!.loai_lo_trinh);
        Assert.Single(ThongBao(_hocVien2));
        Assert.Equal((HttpStatusCode.NoContent, null), await TraLoi(_hocVien2, id, "tham-gia"));
    }

    [Fact]
    public async Task Moi_them_bi_tu_choi_khi_trung_dong_hoac_khong_phu_trach()
    {
        var id = await TaoId(_pt, _hocVien);

        Assert.Equal(HttpStatusCode.UnprocessableEntity, await Moi(_pt, id, _hocVien));
        Assert.Equal(HttpStatusCode.Forbidden, await Moi(_hocVien, id, _hocVien2));
        DoiTrangThaiLoTrinh(id, TrangThaiLoTrinh.hoan_thanh);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, await Moi(_pt, id, _hocVien2));
    }
}
