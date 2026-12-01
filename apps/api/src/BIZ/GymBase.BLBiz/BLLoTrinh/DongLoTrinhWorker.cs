using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>
/// Chạy <see cref="DongLoTrinhService.BLTuHoanThanhAsync"/> mỗi đêm trong host API, và một lần lúc khởi động để bù các đêm
/// server tắt. Lỗi cả lượt chỉ ghi log, không làm sập host, và thử lại sau 5 phút.
/// </summary>
public sealed class DongLoTrinhWorker(
    IServiceScopeFactory scopeFactory,
    TimeProvider timeProvider,
    ILogger<DongLoTrinhWorker> logger) : BackgroundService
{
    private static readonly TimeSpan ChoThuLai = TimeSpan.FromMinutes(5);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            var loi = false;
            try
            {
                await using var scope = scopeFactory.CreateAsyncScope();
                await scope.ServiceProvider.GetRequiredService<DongLoTrinhService>().BLTuHoanThanhAsync(stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                loi = true;
                logger.LogError(ex, "Lượt tự hoàn thành lộ trình lỗi; thử lại sau {ChoThuLai}.", ChoThuLai);
            }

            var cho = loi ? ChoThuLai : DongLoTrinhService.BLChoDenLuotSau(timeProvider.GetUtcNow());
            await Task.Delay(cho, timeProvider, stoppingToken);
        }
    }
}
