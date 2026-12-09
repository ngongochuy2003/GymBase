using GymBase.Base.Crud;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.DLBiz.Contract.DLNhanTin;

public interface ICuocTroChuyenRepository : IBaseRepository<cuoc_tro_chuyen>
{
    Task<cuoc_tro_chuyen?> DLFindByMaHoiThoaiDoiAsync(string maHoiThoaiDoi, CancellationToken cancellationToken);

    /// <summary>
    /// Một trang hội thoại trực tiếp của tài khoản, mới cập nhật trước. Tin nhắn chờ bị từ chối chỉ hiện với người
    /// khởi tạo. <paramref name="trangThai"/> null là lấy mọi trạng thái; <paramref name="truocNgayCapNhat"/> là mốc phân trang.
    /// </summary>
    Task<IReadOnlyList<cuoc_tro_chuyen>> DLGetHoiThoaiTrucTiepAsync(
        Guid taiKhoanId,
        TrangThaiHoiThoai? trangThai,
        int limit,
        DateTime? truocNgayCapNhat,
        CancellationToken cancellationToken);

    /// <summary>Thành viên còn trong nhóm của nhiều hội thoại, một truy vấn.</summary>
    Task<IReadOnlyList<thanh_vien_cuoc_tro_chuyen>> DLGetThanhVienNhieuAsync(
        IReadOnlyCollection<Guid> cuocTroChuyenIds,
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
