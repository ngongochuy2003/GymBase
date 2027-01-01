namespace GymBase.ModuleContracts.TepTin;

/// <summary>Xóa tệp của các tài khoản đã xóa. Job dọn tệp cũng gọi nên tệp nào xóa lỗi sẽ được thử lại.</summary>
public interface ITepTaiKhoanDaXoa
{
    /// <summary>Xóa object trên storage rồi đánh dấu <c>da_xoa</c>; trả số tệp đã xóa.</summary>
    Task<int> BLDonTepTaiKhoanDaXoaAsync(CancellationToken cancellationToken = default);
}
