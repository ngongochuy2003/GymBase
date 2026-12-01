using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>
/// Chạy <see cref="DongLoTrinhService.BLTuHoanThanhAsync"/> mỗi đêm trong host API, và một lần lúc khởi động để bù các đêm
/// server tắt. Lỗi một lượt chỉ ghi log, không làm sập host.
/// </summary>
public sealed class DongLoTrinhWorker(
    IServiceScopeFactory scopeFactory,
    TimeProvider timeProvider,
    ILogger<DongLoTrinhWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await using var scope = scopeFactory.CreateAsyncScope();
                await scope.ServiceProvider.GetRequiredService<DongLoTrinhService>().BLTuHoanThanhAsync(stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogError(ex, "Lượt tự hoàn thành lộ trình lỗi; thử lại ở lượt sau.");
            }

            await Task.Delay(DongLoTrinhService.BLChoDenLuotSau(timeProvider.GetUtcNow()), timeProvider, stoppingToken);
        }
    }
}
