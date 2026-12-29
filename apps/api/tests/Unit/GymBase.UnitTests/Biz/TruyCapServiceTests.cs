using GymBase.Base.Auth;
using GymBase.Base.Exceptions;
using GymBase.BLBiz;
using GymBase.BLBiz.BLQuyenHan;
using GymBase.BLBiz.BLTruyCap;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.TestDoubles;

namespace GymBase.UnitTests.Biz;

/// <summary>Quyền trên bản ghi: PT đã xác minh và đọc dữ liệu của học viên trong lộ trình.</summary>
public class TruyCapServiceTests
{
    private readonly Guid _pt = Guid.CreateVersion7();
    private readonly InMemoryHoSoNguoiDungStore _hoSos = new();
    private readonly HashSet<Guid> _taiKhoanBiKhoa = [];

    private sealed class FakeTrangThai(HashSet<Guid> biKhoa) : ITaiKhoanTrangThaiProvider
    {
        public Task<IReadOnlyList<Guid>> BLLayIdCanAnAsync(bool gomAdmin, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<Guid>>([]);

        public Task<bool> BLKiemTraHoatDongAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
            Task.FromResult(!biKhoa.Contains(taiKhoanId));
    }

    private TruyCapService CreateService() =>
        new(new QuyenHanService(
            new InMemoryHoSoNguoiDungRepository(_hoSos, new InMemoryChiSoCoTheStore()), new FakeTrangThai(_taiKhoanBiKhoa)));

    private void GivenHoSo(LoaiNguoiDung loai, TrangThaiXacMinh xacMinh)
    {
        _hoSos.Set(new ho_so_nguoi_dung { tai_khoan_id = _pt, loai_nguoi_dung = loai, ten_hien_thi = "Người dùng thử" });
        _hoSos.SetPt(new ho_so_pt { ho_so_id = _pt, trang_thai_xac_minh = xacMinh });
    }

    private async Task AssertChuaXacMinh() =>
        Assert.Equal(
            BizErrorCodes.PtNotVerified,
            (await Assert.ThrowsAsync<ForbiddenException>(() =>
                CreateService().BLKiemTraPtDaXacMinhAsync(_pt, CancellationToken.None))).Code);

    [Fact]
    public async Task Verified_pt_passes()
    {
        GivenHoSo(LoaiNguoiDung.pt, TrangThaiXacMinh.da_xac_minh);

        await CreateService().BLKiemTraPtDaXacMinhAsync(_pt, CancellationToken.None);
    }

    [Theory]
    [InlineData(LoaiNguoiDung.pt, TrangThaiXacMinh.dang_xem_xet)]
    [InlineData(LoaiNguoiDung.pt, TrangThaiXacMinh.tu_choi)]
    [InlineData(LoaiNguoiDung.hoc_vien, TrangThaiXacMinh.da_xac_minh)]
    public async Task Unverified_pt_or_student_is_rejected(LoaiNguoiDung loai, TrangThaiXacMinh xacMinh)
    {
        GivenHoSo(loai, xacMinh);

        await AssertChuaXacMinh();
    }

    [Fact]
    public async Task Locked_pt_is_rejected()
    {
        GivenHoSo(LoaiNguoiDung.pt, TrangThaiXacMinh.da_xac_minh);
        _taiKhoanBiKhoa.Add(_pt);

        await AssertChuaXacMinh();
    }

    [Theory]
    [InlineData(TrangThaiThanhVien.tham_gia)]
    [InlineData(TrangThaiThanhVien.da_ket_thuc)]
    [InlineData(TrangThaiThanhVien.cham_dut)]
    public void Hoc_vien_va_nguoi_quan_ly_doc_duoc_du_lieu_cua_thanh_vien_da_tham_gia(TrangThaiThanhVien trangThai)
    {
        var loTrinh = new lo_trinh { nguoi_tao_id = _pt };
        var thanhVien = new lo_trinh_thanh_vien { hoc_vien_id = Guid.CreateVersion7(), trang_thai = trangThai };
        var service = CreateService();

        Assert.Same(thanhVien, service.BLKiemTraDocThanhVien(loTrinh, [thanhVien], thanhVien.hoc_vien_id, _pt));
        Assert.Same(
            thanhVien,
            service.BLKiemTraDocThanhVien(loTrinh, [thanhVien], thanhVien.hoc_vien_id, thanhVien.hoc_vien_id));
        // Id của người khác (IDOR).
        Assert.Throws<ForbiddenException>(() =>
            service.BLKiemTraDocThanhVien(loTrinh, [thanhVien], thanhVien.hoc_vien_id, Guid.CreateVersion7()));
    }

    [Theory]
    [InlineData(TrangThaiThanhVien.cho_chap_nhan)]
    [InlineData(TrangThaiThanhVien.tu_choi)]
    [InlineData(TrangThaiThanhVien.da_huy)]
    public void Thanh_vien_chua_tung_tham_gia_thi_khong_co_du_lieu_de_doc(TrangThaiThanhVien trangThai)
    {
        var loTrinh = new lo_trinh { nguoi_tao_id = _pt };
        var thanhVien = new lo_trinh_thanh_vien { hoc_vien_id = Guid.CreateVersion7(), trang_thai = trangThai };

        Assert.Throws<NotFoundException>(() =>
            CreateService().BLKiemTraDocThanhVien(loTrinh, [thanhVien], thanhVien.hoc_vien_id, _pt));
        Assert.Throws<ForbiddenException>(() => CreateService()
            .BLKiemTraDocThanhVien(loTrinh, [thanhVien], thanhVien.hoc_vien_id, thanhVien.hoc_vien_id));
    }
}
