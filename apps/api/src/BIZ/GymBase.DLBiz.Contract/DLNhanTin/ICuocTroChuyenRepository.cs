using GymBase.Base.Crud;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.DLBiz.Contract.DLNhanTin;

/// <summary>Một thành viên vừa rời một hội thoại.</summary>
public sealed record ThanhVienVuaRoi(Guid CuocTroChuyenId, Guid TaiKhoanId);

public interface ICuocTroChuyenRepository : IBaseRepository<cuoc_tro_chuyen>
{
    Task<cuoc_tro_chuyen?> DLFindByMaHoiThoaiDoiAsync(string maHoiThoaiDoi, CancellationToken cancellationToken);

    /// <summary>Nhóm chat của lộ trình; null là lộ trình chưa có nhóm.</summary>
    Task<cuoc_tro_chuyen?> DLFindByLoTrinhIdAsync(Guid loTrinhId, CancellationToken cancellationToken);

    /// <summary>
    /// Một trang hội thoại của tài khoản (chat 1-1 và Nhóm chat còn là thành viên), mới cập nhật trước. Tin nhắn chờ bị từ
    /// chối chỉ hiện với người khởi tạo. <paramref name="trangThai"/> null là lấy mọi trạng thái (Nhóm chat luôn là
    /// <c>da_chap_nhan</c>). Mốc phân trang là <c>ngay_cap_nhat</c> và <c>Id</c> của hội thoại cuối trang trước;
    /// thiếu <paramref name="truocId"/> (app cũ) thì chỉ lọc theo ngày.
    /// </summary>
    Task<IReadOnlyList<cuoc_tro_chuyen>> DLGetHoiThoaiAsync(
        Guid taiKhoanId,
        TrangThaiHoiThoai? trangThai,
        int limit,
        DateTime? truocNgayCapNhat,
        Guid? truocId,
        CancellationToken cancellationToken);

    /// <summary>Thành viên còn trong nhóm của nhiều hội thoại, một truy vấn.</summary>
    Task<IReadOnlyList<thanh_vien_cuoc_tro_chuyen>> DLGetThanhVienNhieuAsync(
        IReadOnlyCollection<Guid> cuocTroChuyenIds,
        CancellationToken cancellationToken);

    Task DLThemThanhVienAsync(thanh_vien_cuoc_tro_chuyen thanhVien, CancellationToken cancellationToken);

    /// <summary>Mọi dòng thành viên của hội thoại, kể cả người đã rời (<c>ngay_roi</c> khác null).</summary>
    Task<IReadOnlyList<thanh_vien_cuoc_tro_chuyen>> DLGetTatCaThanhVienAsync(
        Guid cuocTroChuyenId,
        CancellationToken cancellationToken);

    /// <summary>Đặt <c>ngay_roi</c> cho một thành viên còn trong hội thoại. Trả false khi người đó không còn ở trong.</summary>
    Task<bool> DLRoiAsync(Guid cuocTroChuyenId, Guid taiKhoanId, DateTime ngayRoi, CancellationToken cancellationToken);

    /// <summary>
    /// Cho rời mọi Nhóm chat mà một trong hai tài khoản là PT của lộ trình và người kia là thành viên còn ở trong (áp dụng
    /// khi chặn). Chỉ người không phải PT rời. Trả những người vừa rời.
    /// </summary>
    Task<IReadOnlyList<ThanhVienVuaRoi>> DLRoiNhomGiuaHaiTaiKhoanAsync(
        Guid taiKhoanA,
        Guid taiKhoanB,
        DateTime ngayRoi,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<thanh_vien_cuoc_tro_chuyen>> DLGetThanhVienAsync(
        Guid cuocTroChuyenId,
        CancellationToken cancellationToken);

    Task<thanh_vien_cuoc_tro_chuyen?> DLFindThanhVienAsync(
        Guid cuocTroChuyenId,
        Guid taiKhoanId,
        CancellationToken cancellationToken);

    /// <summary>
    /// Khóa dòng hội thoại (SELECT ... FOR UPDATE), tăng <c>thu_tu_cuoi</c> thêm <paramref name="soLuong"/> và trả
    /// số mới (số của tin cuối trong dải vừa cấp). Phải gọi trong <c>IGiaoDich</c>: khóa giữ đến hết transaction,
    /// người gửi cùng hội thoại chờ nhau ở đây; rollback thì bộ đếm trở lại giá trị cũ.
    /// </summary>
    Task<long> DLCapSoThuTuAsync(Guid cuocTroChuyenId, int soLuong, CancellationToken cancellationToken);

    /// <summary>Bật hoặc tắt chuông của một thành viên còn trong hội thoại. Trả false khi người đó không phải thành viên.</summary>
    Task<bool> DLDatTatChuongAsync(
        Guid cuocTroChuyenId,
        Guid taiKhoanId,
        bool tatChuong,
        CancellationToken cancellationToken);

    /// <summary>Đặt mốc đã xem; chỉ tiến lên (mốc cũ lớn hơn hoặc bằng thì giữ nguyên). Trả true khi mốc thật sự tăng.</summary>
    Task<bool> DLCapNhatNgayDocDenAsync(
        Guid cuocTroChuyenId,
        Guid taiKhoanId,
        DateTime ngayDocDen,
        CancellationToken cancellationToken);
}
