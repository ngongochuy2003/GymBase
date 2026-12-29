using GymBase.Base.Auth;
using GymBase.DLAuth.Contract.DLPhienDangNhap;
using GymBase.DLAuth.Contract.DLTaiKhoan;
using GymBase.ModuleContracts.TaiKhoan;

namespace GymBase.BLAuth.BLTaiKhoan;

/// <summary>Cho nhóm khác đọc tài khoản để hiển thị và thống kê ở trang quản trị.</summary>
public sealed class TaiKhoanTraCuuService(ITaiKhoanRepository taiKhoans, IPhienDangNhapRepository phiens) : ITaiKhoanTraCuu
{
    public async Task<IReadOnlyDictionary<Guid, TaiKhoanTomTat>> BLLayTomTatAsync(
        IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken) =>
        (await taiKhoans.DLFindByIdsAsync(ids.Distinct().ToList(), cancellationToken))
            .ToDictionary(u => u.Id, u => new TaiKhoanTomTat(u.Id, u.ho_ten, u.email, u.vai_tro, u.dang_hoat_dong, u.ngay_tao, u.ngay_xoa != null));

    public Task<IReadOnlyList<Guid>> BLLayIdDangHoatDongAsync(Guid? sauId, int soLuong, CancellationToken cancellationToken) =>
        taiKhoans.DLGetIdDangHoatDongAsync(AppRoles.User, sauId, soLuong, cancellationToken);

    public async Task<ThongKeTaiKhoan> BLThongKeAsync(DateTime tuNgay, DateTime dungTu, CancellationToken cancellationToken)
    {
        var soLieu = await taiKhoans.DLCountTongHopAsync(cancellationToken);
        return new ThongKeTaiKhoan(
            soLieu.Tong,
            soLieu.BiKhoa,
            soLieu.QuanTri,
            await phiens.DLCountTaiKhoanDungAsync(dungTu, cancellationToken),
            await taiKhoans.DLCountMoiTheoNgayAsync(tuNgay, cancellationToken));
    }
}
