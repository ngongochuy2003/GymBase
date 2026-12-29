namespace GymBase.ModuleContracts.TaiKhoan;

/// <summary>Dữ liệu nghiệp vụ của một tài khoản, để nhóm Auth xóa khi xóa tài khoản. Hiện thực nằm ở BLBiz.</summary>
public interface IDuLieuTaiKhoan
{
    /// <summary>
    /// Đóng lộ trình người đó quản lý và rút người đó khỏi lộ trình đang tham gia, có báo cho người còn lại. Tự mở transaction
    /// riêng nên phải gọi ngoài <c>IGiaoDich</c>; gọi lại không làm gì thêm.
    /// </summary>
    Task BLRoiLoTrinhAsync(Guid taiKhoanId, CancellationToken cancellationToken);

    /// <summary>Xóa hoặc ẩn danh hồ sơ, bài viết, bình luận, số đo, check-in và kết nối. Gọi trong transaction của người gọi.</summary>
    Task BLXoaDuLieuAsync(Guid taiKhoanId, CancellationToken cancellationToken);
}
