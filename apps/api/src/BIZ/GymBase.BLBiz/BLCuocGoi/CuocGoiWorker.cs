using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GymBase.BLBiz.BLCuocGoi;

/// <summary>
/// Mỗi vài giây (<see cref="CuocGoiOptions.ChuKyWorkerGiay"/>) chuyển cuộc gọi quá hạn đổ chuông thành cuộc gọi nhỡ qua
/// <see cref="CuocGoiService.BLXuLyQuaHanAsync"/>. Lỗi cả lượt chỉ ghi log, không làm sập host; lượt sau thử lại.
/// </summary>
public sealed class CuocGoiWorker(
    IServiceScopeFactory scopeFactory,
    TimeProvider timeProvider,
    IOptions<CuocGoiOptions> options,
    ILogger<CuocGoiWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var chuKy = TimeSpan.FromSeconds(options.Value.ChuKyWorkerGiay);
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await using var scope = scopeFactory.CreateAsyncScope();
                await scope.ServiceProvider.GetRequiredService<CuocGoiService>().BLXuLyQuaHanAsync(stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogError(ex, "Lượt xử lý cuộc gọi quá hạn đổ chuông lỗi; thử lại sau {ChuKy}.", chuKy);
            }

            await Task.Delay(chuKy, timeProvider, stoppingToken);
        }
    }
}
