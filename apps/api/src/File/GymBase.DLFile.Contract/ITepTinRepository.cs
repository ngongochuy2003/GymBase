using GymBase.Base.Crud;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.DLFile.Contract;

public interface ITepTinRepository : IBaseRepository<tep_tin>
{
    /// <summary>Các tệp theo danh sách <c>Id</c>, bỏ qua Id không có. Không bảo đảm thứ tự.</summary>
    Task<IReadOnlyList<tep_tin>> DLFindByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken ct = default);

    /// <summary>
    /// Tệp mồ côi cần dọn: <c>cho_tai_len</c> hoặc <c>loi</c> tạo trước <paramref name="choTaiLenTruoc"/>, và <c>da_tai_len</c> chưa gắn
    /// vào đâu, đã xác nhận trước <paramref name="daTaiLenTruoc"/>. Cũ nhất trước, tối đa <paramref name="soLuong"/> dòng.
    /// </summary>
    Task<IReadOnlyList<tep_tin>> DLFindStaleAsync(
        DateTime choTaiLenTruoc, DateTime daTaiLenTruoc, int soLuong, CancellationToken ct = default);

    /// <summary>
    /// Tệp đang chờ xử lý nền: <c>cho_xu_ly</c>, tệp ảnh hoặc video cũ chưa có ảnh xem trước (làm bù, không đổi trạng thái trong migration để bản API cũ không đụng tới), hoặc <c>dang_xu_ly</c> mà worker nhận từ trước <paramref name="nhanTruoc"/> (worker đã chết).
    /// Cũ nhất trước, tối đa <paramref name="soLuong"/> dòng.
    /// </summary>
    Task<IReadOnlyList<tep_tin>> DLFindPendingProcessingAsync(DateTime nhanTruoc, int soLuong, CancellationToken ct = default);

    /// <summary>
    /// Nhận việc xử lý một tệp: chỉ thành công khi dòng vẫn đúng trạng thái và mốc nhận như <paramref name="daThay"/>, nên nhiều worker
    /// không xử lý trùng một tệp. Trả <c>true</c> cho worker thắng.
    /// </summary>
    Task<bool> DLTryClaimProcessingAsync(tep_tin daThay, DateTime now, CancellationToken ct = default);

    /// <summary>Mọi tệp một tài khoản đã xin upload từ <paramref name="tuNgayUtc"/> (mọi trạng thái), để đếm hạn mức.</summary>
    Task<IReadOnlyList<tep_tin>> DLFindByUploaderSinceAsync(Guid nguoiTaiLenId, DateTime tuNgayUtc, CancellationToken ct = default);

    /// <summary>Các tệp đã gắn (<c>da_lien_ket</c>) vào một đối tượng với một mục đích, mới nhất trước.</summary>
    Task<IReadOnlyList<tep_tin>> DLFindLinkedAsync(
        LoaiDoiTuongTepTin loaiDoiTuong, Guid doiTuongId, string mucDich, CancellationToken ct = default);

    /// <summary>Tất cả tệp đang gắn vào một đối tượng (mọi mục đích), dùng kiểm tra bài viết nhiều tệp đã duyệt hết chưa.</summary>
    Task<IReadOnlyList<tep_tin>> DLFindByObjectAsync(
        LoaiDoiTuongTepTin loaiDoiTuong, Guid doiTuongId, CancellationToken ct = default);

    /// <summary>Lọc tệp theo danh sách trạng thái kiểm duyệt (dùng cho hàng chờ Admin).</summary>
    Task<IReadOnlyList<tep_tin>> DLFindByModerationStatusesAsync(
        IReadOnlyCollection<TrangThaiKiemDuyet> trangThais,
        string? loaiMedia,
        CheDoTruyCap? cheDoTruyCap,
        int toiDa,
        CancellationToken ct = default);

    /// <summary>Đếm số lượng tệp theo từng trạng thái kiểm duyệt (dùng cho thống kê Admin).</summary>
    Task<IReadOnlyDictionary<TrangThaiKiemDuyet, int>> DLCountByModerationStatusAsync(CancellationToken ct = default);

    /// <summary>Tệp chưa đánh dấu <c>da_xoa</c> của các tài khoản đã xóa.</summary>
    Task<IReadOnlyList<tep_tin>> DLFindCuaTaiKhoanDaXoaAsync(int soLuong, CancellationToken ct = default);

    /// <summary>
    /// Xóa hẳn một tệp chưa gắn vào đâu, cùng việc và kết quả kiểm duyệt của nó (hai bảng này trỏ tới tệp nên chặn việc xóa).
    /// Tệp đã gắn hoặc không có thì không xóa gì và trả false.
    /// </summary>
    Task<bool> DLDeleteChuaGanAsync(Guid id, CancellationToken ct = default);

    /// <summary>Đánh dấu <c>da_xoa</c> và bỏ tên tệp gốc (có thể chứa thông tin cá nhân). Giữ dòng vì bảng khác trỏ tới.</summary>
    Task DLDeleteNoiDungAsync(Guid id, CancellationToken ct = default);
}
