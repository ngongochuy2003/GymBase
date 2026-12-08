using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>Chạy <see cref="LoTrinhNhacGioService.BLTaoHopThuAsync"/> mỗi 5 phút trong host API. Lỗi cả lượt chỉ ghi log.</summary>
public sealed class LoTrinhNhacGioWorker(
    IServiceScopeFactory scopeFactory,
    TimeProvider timeProvider,
    ILogger<LoTrinhNhacGioWorker> logger) : BackgroundService
{
    private static readonly TimeSpan ChuKy = TimeSpan.FromMinutes(5);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await using var scope = scopeFactory.CreateAsyncScope();
                await scope.ServiceProvider.GetRequiredService<LoTrinhNhacGioService>().BLTaoHopThuAsync(stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogError(ex, "Lượt tạo nhắc giờ trong hộp thư lỗi; thử lại sau {ChuKy}.", ChuKy);
            }

            await Task.Delay(ChuKy, timeProvider, stoppingToken);
        }
    }
}
