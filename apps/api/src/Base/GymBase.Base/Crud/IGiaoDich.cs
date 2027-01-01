namespace GymBase.Base.Crud;

/// <summary>
/// Chạy một nhóm thao tác ghi qua nhiều bảng trong một giao dịch DB. Gọi lồng nhau thì dùng chung giao dịch ngoài cùng.
/// Hành động có thể được chạy lại (deadlock, mất kết nối) nên phải đọc lại dữ liệu ở bên trong.
/// </summary>
public interface IGiaoDich
{
    Task ExecuteAsync(Func<CancellationToken, Task> hanhDong, CancellationToken cancellationToken = default);

    Task<T> ExecuteAsync<T>(Func<CancellationToken, Task<T>> hanhDong, CancellationToken cancellationToken = default);

    /// <summary>
    /// Như <c>ExecuteAsync</c> nhưng khóa trước các tài khoản: các request cùng khóa một tài khoản chạy lần lượt, nên bước
    /// kiểm tra rồi mới ghi thấy đúng kết quả của request trước (bấm nút nhiều lần, hai người cùng bấm).
    /// </summary>
    Task<T> ExecuteKhoaTaiKhoanAsync<T>(
        IReadOnlyCollection<Guid> taiKhoanIds,
        Func<CancellationToken, Task<T>> hanhDong,
        CancellationToken cancellationToken = default);

    /// <inheritdoc cref="ExecuteKhoaTaiKhoanAsync{T}"/>
    Task ExecuteKhoaTaiKhoanAsync(
        IReadOnlyCollection<Guid> taiKhoanIds,
        Func<CancellationToken, Task> hanhDong,
        CancellationToken cancellationToken = default) =>
        ExecuteKhoaTaiKhoanAsync(
            taiKhoanIds,
            async ct =>
            {
                await hanhDong(ct);
                return true;
            },
            cancellationToken);
}
