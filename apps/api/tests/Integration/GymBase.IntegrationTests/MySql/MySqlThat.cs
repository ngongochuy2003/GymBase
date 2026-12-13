using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.IntegrationTests.MySql;

/// <summary>
/// Test chạy trên MySQL 8.4 thật. Mặc định bị bỏ qua để <c>dotnet test</c> không cần DB; đặt biến môi trường
/// <see cref="BienMoiTruong"/> (chuỗi kết nối tới một DB dùng một lần, không phải DB dev) để chạy. Chạy lần đầu tự áp mọi migration.
/// Mỗi test dùng id mới nên không cần dọn dữ liệu giữa các test, nhưng DB nên bỏ đi sau khi chạy.
/// </summary>
internal static class MySqlThat
{
    public const string BienMoiTruong = "GYMBASE_TEST_MYSQL";

    public static string? ChuoiKetNoi { get; } = Environment.GetEnvironmentVariable(BienMoiTruong);

    private static readonly Lazy<Task> DaMigrate = new(async () =>
    {
        await using var db = TaoDb();
        await db.Database.MigrateAsync();
    });

    public static Task SanSangAsync() => DaMigrate.Value;

    public static AppDbContext TaoDb()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>();
        PersistenceServiceCollectionExtensions.ConfigureMySql(options, ChuoiKetNoi!);
        return new AppDbContext(options.Options);
    }
}

/// <summary><see cref="FactAttribute"/> chỉ chạy khi có MySQL thật (<see cref="MySqlThat.BienMoiTruong"/>).</summary>
public sealed class MySqlFactAttribute : FactAttribute
{
    public MySqlFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(MySqlThat.ChuoiKetNoi))
        {
            Skip = $"Cần MySQL thật: đặt biến môi trường {MySqlThat.BienMoiTruong}.";
        }
    }
}
