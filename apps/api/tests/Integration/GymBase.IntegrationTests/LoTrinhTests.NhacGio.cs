using GymBase.BLBiz.BLLoTrinh;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.TestDoubles;
using Microsoft.Extensions.DependencyInjection;

namespace GymBase.IntegrationTests;

/// <summary>Nhắc giờ ghi vào hộp thư của học viên (kênh local, ADR-2 quyết định 17).</summary>
public sealed partial class LoTrinhTests
{
    private async Task ChayNhacGio(DateTimeOffset bayGio)
    {
        Lay<DongHoThu>().CoDinh = bayGio;
        await using var scope = _app.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<LoTrinhNhacGioService>().BLTaoHopThuAsync(CancellationToken.None);
        Lay<DongHoThu>().CoDinh = null;
    }

    private thong_bao[] NhacTrongHopThu(Guid nguoi) =>
        ThongBao(nguoi).Where(t => t.loai_thong_bao == LoaiThongBao.nhac_an).ToArray();

    [Fact]
    public async Task Sap_toi_gio_an_thi_hop_thu_co_nhac_hien_tu_dung_gio_va_chay_lai_khong_nhan_doi()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);

        await ChayNhacGio(GioVietNam(ThuHai, 6, 40));
        await ChayNhacGio(GioVietNam(ThuHai, 6, 50));
        await ChayNhacGio(GioVietNam(ThuHai, 6, 55));

        var nhac = Assert.Single(NhacTrongHopThu(_hocVien));
        Assert.Equal(KenhThongBao.local, nhac.kenh);
        Assert.Equal("lich_nhiem_vu", nhac.loai_doi_tuong);
        Assert.Equal(Dong(id, LoaiNhiemVu.bua_an), nhac.doi_tuong_id);
        Assert.Equal(GioVietNam(ThuHai, 7).UtcDateTime, nhac.thoi_diem_du_kien);
        Assert.Empty(NhacTrongHopThu(_pt));
    }

    [Fact]
    public async Task Con_xa_gio_an_thi_chua_tao_nhac()
    {
        await TaoTuThuHai(_pt, _hocVien);

        await ChayNhacGio(GioVietNam(ThuHai, 5, 0));

        Assert.Empty(NhacTrongHopThu(_hocVien));
    }

    [Fact]
    public async Task Da_check_in_bua_an_roi_thi_khong_nhac_nua()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        await GuiDuoc(_hocVien, id, NoiDung(Dong(id, LoaiNhiemVu.bua_an), "da_an"), GioVietNam(ThuHai, 6, 50));

        await ChayNhacGio(GioVietNam(ThuHai, 6, 55));

        Assert.Empty(NhacTrongHopThu(_hocVien));
    }

    [Fact]
    public async Task Lo_trinh_da_dong_thi_khong_nhac()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        DoiTrangThaiLoTrinh(id, TrangThaiLoTrinh.hoan_thanh);

        await ChayNhacGio(GioVietNam(ThuHai, 6, 55));

        Assert.Empty(NhacTrongHopThu(_hocVien));
    }
}
