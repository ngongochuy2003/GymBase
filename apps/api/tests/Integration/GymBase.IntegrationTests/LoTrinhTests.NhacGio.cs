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
    public async Task Toi_gio_an_thi_hop_thu_co_nhac_ghi_dung_gio_va_chay_lai_khong_nhan_doi()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);

        await ChayNhacGio(GioVietNam(ThuHai, 7, 0));
        await ChayNhacGio(GioVietNam(ThuHai, 7, 5));
        await ChayNhacGio(GioVietNam(ThuHai, 7, 10));

        var nhac = Assert.Single(NhacTrongHopThu(_hocVien));
        Assert.Equal(KenhThongBao.local, nhac.kenh);
        Assert.Equal("lich_nhiem_vu", nhac.loai_doi_tuong);
        Assert.Equal(Dong(id, LoaiNhiemVu.bua_an), nhac.doi_tuong_id);
        Assert.Equal(GioVietNam(ThuHai, 7).UtcDateTime, nhac.thoi_diem_du_kien);
        Assert.Empty(NhacTrongHopThu(_pt));
    }

    [Fact]
    public async Task Chua_toi_gio_an_thi_chua_tao_nhac()
    {
        await TaoTuThuHai(_pt, _hocVien);

        await ChayNhacGio(GioVietNam(ThuHai, 6, 59));

        Assert.Empty(NhacTrongHopThu(_hocVien));
    }

    [Fact]
    public async Task Da_check_in_bua_an_roi_thi_khong_nhac_nua()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        await GuiDuoc(_hocVien, id, NoiDung(Dong(id, LoaiNhiemVu.bua_an), "da_an"), GioVietNam(ThuHai, 6, 50));

        await ChayNhacGio(GioVietNam(ThuHai, 7, 0));

        Assert.Empty(NhacTrongHopThu(_hocVien));
    }

    [Fact]
    public async Task Lo_trinh_da_dong_thi_khong_nhac()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        DoiTrangThaiLoTrinh(id, TrangThaiLoTrinh.hoan_thanh);

        await ChayNhacGio(GioVietNam(ThuHai, 7, 0));

        Assert.Empty(NhacTrongHopThu(_hocVien));
    }

    [Theory]
    [InlineData(18, 0)]
    [InlineData(6, 1)]
    public async Task Chi_nhac_moc_sau_luc_hoc_vien_tham_gia(int gioThamGia, int soNhac)
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var thanhVien = ThanhVienCua(id, _hocVien);
        thanhVien.ngay_bat_dau = GioVietNam(ThuHai, gioThamGia).UtcDateTime;
        Bang<lo_trinh_thanh_vien>().TryReplace(thanhVien);

        // Bữa ăn 07:00 còn trong khung, cân nặng và ảnh cơ thể còn làm được đến hết ngày.
        await ChayNhacGio(GioVietNam(ThuHai, Math.Max(gioThamGia, 7), 40));

        Assert.Equal(soNhac, ThongBao(_hocVien).Count(t => t.loai_thong_bao == LoaiThongBao.nhac_an));
        Assert.DoesNotContain(
            ThongBao(_hocVien), t => t.kenh == KenhThongBao.local && t.thoi_diem_du_kien < thanhVien.ngay_bat_dau);
    }
}
