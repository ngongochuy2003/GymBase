using GymBase.Base.Crud;
using Microsoft.EntityFrameworkCore;

namespace GymBase.Persistence;

/// <summary>
/// Hiện thực <see cref="IGiaoDich"/> bằng EF Core kèm execution strategy để tương thích <c>EnableRetryOnFailure</c>.
/// </summary>
public sealed class EfGiaoDich(AppDbContext db) : IGiaoDich
{
    public Task ExecuteAsync(Func<CancellationToken, Task> hanhDong, CancellationToken cancellationToken = default) =>
        db.ChayTrongGiaoDichAsync(hanhDong, cancellationToken);

    public Task<T> ExecuteAsync<T>(Func<CancellationToken, Task<T>> hanhDong, CancellationToken cancellationToken = default) =>
        db.ChayTrongGiaoDichAsync(hanhDong, cancellationToken);

    public Task<T> ExecuteKhoaTaiKhoanAsync<T>(
        IReadOnlyCollection<Guid> taiKhoanIds,
        Func<CancellationToken, Task<T>> hanhDong,
        CancellationToken cancellationToken = default) =>
        db.ChayTrongGiaoDichAsync(
            async ct =>
            {
                // Khóa trước mọi lệnh đọc: MySQL chụp dữ liệu ở lệnh đọc đầu tiên, đọc trước khi khóa sẽ thấy bản cũ.
                await KhoaTaiKhoanAsync(taiKhoanIds, ct);
                return await hanhDong(ct);
            },
            cancellationToken);

    private async Task KhoaTaiKhoanAsync(IReadOnlyCollection<Guid> taiKhoanIds, CancellationToken cancellationToken)
    {
        // Id lưu dạng chữ thường có gạch ngang (GuidToStringConverter); SQL thô không qua converter. Khóa theo một thứ tự
        // cố định để hai request khóa cùng một cặp tài khoản không chờ nhau.
        foreach (var id in taiKhoanIds.Select(t => t.ToString("D")).Distinct().Order(StringComparer.Ordinal))
        {
            await db.Database
                .SqlQuery<string>($"SELECT `Id` AS `Value` FROM `tai_khoan` WHERE `Id` = {id} FOR UPDATE")
                .ToListAsync(cancellationToken);
        }
    }
}
