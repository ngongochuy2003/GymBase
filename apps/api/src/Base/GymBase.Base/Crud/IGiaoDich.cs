namespace GymBase.Base.Crud;

/// <summary>
/// Chạy một nhóm thao tác ghi qua nhiều bảng trong một giao dịch DB.
/// </summary>
public interface IGiaoDich
{
    Task ExecuteAsync(Func<CancellationToken, Task> hanhDong, CancellationToken cancellationToken = default);

    Task<T> ExecuteAsync<T>(Func<CancellationToken, Task<T>> hanhDong, CancellationToken cancellationToken = default);
}
