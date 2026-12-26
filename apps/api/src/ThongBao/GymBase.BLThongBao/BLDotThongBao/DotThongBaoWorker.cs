using GymBase.BLThongBao.BLDayThongBao;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GymBase.BLThongBao.BLDotThongBao;

/// <summary>Phát các đợt thông báo hàng loạt trong host API. Còn việc thì làm tiếp ngay, hết việc mới chờ lượt sau.</summary>
public sealed class DotThongBaoWorker(
    IServiceScopeFactory scopeFactory,
    IOptions<ThongBaoOptions> options,
    ILogger<DotThongBaoWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(Math.Max(1, options.Value.IntervalSeconds)));
        do
        {
            try
            {
                while (await PhatMotLoAsync(stoppingToken))
                {
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Lượt phát thông báo hàng loạt lỗi; thử lại ở lượt sau.");
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    private async Task<bool> PhatMotLoAsync(CancellationToken ct)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<DotThongBaoGuiService>().BLPhatLoTiepAsync(ct);
    }
}
