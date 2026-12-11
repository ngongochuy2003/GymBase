using GymBase.Base.Crud;
using Microsoft.EntityFrameworkCore;

namespace GymBase.Persistence;

/// <summary>
/// Hiện thực <see cref="IGiaoDich"/> bằng EF Core kèm execution strategy để tương thích <c>EnableRetryOnFailure</c>.
/// </summary>
public sealed class EfGiaoDich(AppDbContext db) : IGiaoDich
{
    public Task ExecuteAsync(Func<CancellationToken, Task> hanhDong, CancellationToken cancellationToken = default) =>
        ExecuteAsync(
            async ct =>
            {
                await hanhDong(ct);
                return true;
            },
            cancellationToken);

    public Task<T> ExecuteAsync<T>(Func<CancellationToken, Task<T>> hanhDong, CancellationToken cancellationToken = default)
    {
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
}
