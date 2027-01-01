using GymBase.Entities.Biz;

namespace GymBase.DLBiz.Contract.DLXoaDuLieu;

public interface IXoaDuLieuRepository
{
    /// <summary>Lộ trình đang hoạt động do người này tạo hoặc làm PT.</summary>
    Task<IReadOnlyList<lo_trinh>> DLFindLoTrinhQuanLyAsync(Guid taiKhoanId, CancellationToken cancellationToken);

    /// <summary>
    /// Chấm dứt tư cách học viên đang tham gia và hủy lời mời đang chờ. Trả lộ trình đang hoạt động vừa bị rút khỏi.
    /// </summary>
    Task<IReadOnlyList<lo_trinh>> DLDeleteThanhVienDangThamGiaAsync(
        Guid taiKhoanId, DateTime now, CancellationToken cancellationToken);

    /// <summary>Xóa hoặc ẩn danh dữ liệu nghiệp vụ của tài khoản. Không tự mở transaction.</summary>
    Task DLDeleteDuLieuAsync(Guid taiKhoanId, string tenThayThe, DateTime now, CancellationToken cancellationToken);
}
