using Microsoft.EntityFrameworkCore;

namespace GymBase.Persistence;

public static class GiaoDichExtensions
{
    /// <summary>
    /// Chạy <paramref name="hanhDong"/> trong một transaction có thử lại khi deadlock hay mất kết nối. Đang ở trong
    /// transaction khác thì chạy chung: transaction ngoài lo commit và thử lại.
    /// </summary>
    public static Task<T> ChayTrongGiaoDichAsync<T>(
        this AppDbContext db, Func<CancellationToken, Task<T>> hanhDong, CancellationToken cancellationToken)
    {
        if (db.Database.CurrentTransaction is not null)
        {
            return hanhDong(cancellationToken);
        }

        // EnableRetryOnFailure: transaction phải nằm trong execution strategy.
        var strategy = db.Database.CreateExecutionStrategy();
        return strategy.ExecuteAsync(async () =>
        {
            db.ChangeTracker.Clear();
            await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
            var ketQua = await hanhDong(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return ketQua;
        });
    }

    /// <inheritdoc cref="ChayTrongGiaoDichAsync{T}"/>
    public static Task ChayTrongGiaoDichAsync(
        this AppDbContext db, Func<CancellationToken, Task> hanhDong, CancellationToken cancellationToken) =>
        db.ChayTrongGiaoDichAsync(
            async ct =>
            {
                await hanhDong(ct);
                return true;
            },
            cancellationToken);
}
