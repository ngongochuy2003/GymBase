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

    /// <summary>
    /// Khóa dòng hội thoại đến hết transaction hiện tại (SELECT ... FOR UPDATE) và trả <c>thu_tu_cuoi</c> mới nhất.
    /// Phải gọi trong <c>IGiaoDich</c>; người gửi cùng hội thoại chờ nhau ở đây.
    /// </summary>
    Task<long> DLKhoaLayThuTuCuoiAsync(Guid cuocTroChuyenId, CancellationToken cancellationToken);

    /// <summary>Ghi bộ đếm; chỉ gọi sau <see cref="DLKhoaLayThuTuCuoiAsync"/> trong cùng transaction.</summary>
    Task DLGhiThuTuCuoiAsync(Guid cuocTroChuyenId, long thuTuCuoi, CancellationToken cancellationToken);

    Task DLCapNhatNgayDocDenAsync(
        Guid cuocTroChuyenId,
        Guid taiKhoanId,
        DateTime ngayDocDen,
        CancellationToken cancellationToken);
}
