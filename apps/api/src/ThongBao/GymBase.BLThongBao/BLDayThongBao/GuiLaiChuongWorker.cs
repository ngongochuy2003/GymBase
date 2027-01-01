using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GymBase.BLThongBao.BLDayThongBao;

/// <summary>
/// Gửi lại ở nền các tin chuông cuộc gọi chưa gửi được, để request của người gọi không phải chờ. Mỗi tin một luồng riêng (một
/// thiết bị hỏng không giữ chân thiết bị khác), tối đa <see cref="ThongBaoOptions.MaxParallelSends"/> tin cùng lúc.
/// </summary>
public sealed class GuiLaiChuongWorker(
    HangDoiGuiLaiChuong hangDoi,
    IServiceScopeFactory scopeFactory,
    IOptions<ThongBaoOptions> options,
    ILogger<GuiLaiChuongWorker> logger) : BackgroundService
{
    protected override Task ExecuteAsync(CancellationToken stoppingToken) => Parallel.ForEachAsync(
        hangDoi.DocAsync(stoppingToken),
        new ParallelOptions { MaxDegreeOfParallelism = Math.Max(1, options.Value.MaxParallelSends), CancellationToken = stoppingToken },
        GuiLaiAsync);

    private async ValueTask GuiLaiAsync(ViecGuiLaiChuong viec, CancellationToken ct)
    {
        try
        {
            await using var scope = scopeFactory.CreateAsyncScope();
            await scope.ServiceProvider.GetRequiredService<GuiLaiChuongService>().BLGuiLaiAsync(viec, ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogError(ex, "Gửi lại chuông cuoc_goi={CuocGoiId} thiet_bi={ThietBiId} lỗi.", viec.CuocGoiId, viec.ThietBiId);
        }
    }
}
