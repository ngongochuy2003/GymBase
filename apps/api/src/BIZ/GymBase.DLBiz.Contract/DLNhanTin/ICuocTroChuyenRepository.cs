using GymBase.Base.Crud;
using GymBase.Entities.Biz;

namespace GymBase.DLBiz.Contract.DLNhanTin;

public interface ICuocTroChuyenRepository : IBaseRepository<cuoc_tro_chuyen>
{
    Task<cuoc_tro_chuyen?> DLFindByMaHoiThoaiDoiAsync(string maHoiThoaiDoi, CancellationToken cancellationToken);

    Task<IReadOnlyList<cuoc_tro_chuyen>> DLGetHoiThoaiCuaTaiKhoanAsync(
        Guid taiKhoanId,
        CancellationToken cancellationToken);

    Task DLThemThanhVienAsync(thanh_vien_cuoc_tro_chuyen thanhVien, CancellationToken cancellationToken);

    Task<IReadOnlyList<thanh_vien_cuoc_tro_chuyen>> DLGetThanhVienAsync(
        Guid cuocTroChuyenId,
        CancellationToken cancellationToken);

    Task<thanh_vien_cuoc_tro_chuyen?> DLFindThanhVienAsync(
        Guid cuocTroChuyenId,
        Guid taiKhoanId,
        CancellationToken cancellationToken);

    Task DLCapNhatNgayDocDenAsync(
        Guid cuocTroChuyenId,
        Guid taiKhoanId,
        DateTime ngayDocDen,
        CancellationToken cancellationToken);
}
