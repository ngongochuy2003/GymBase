using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GymBase.BLFile.BLKiemDuyet;

/// <summary>
/// Worker nền quét hàng đợi <c>kiem_duyet_job</c> theo định kỳ và đẩy sang <see cref="KiemDuyetXuLyService"/>.
/// Khi lưu lượng tăng có thể tách sang tiến trình riêng dùng cùng codebase mà không đổi cơ chế lease/lock_token.
/// </summary>
public sealed class KiemDuyetWorker(
    IServiceScopeFactory scopeFactory,
    IOptions<ModerationOptions> options,
    ILogger<KiemDuyetWorker> logger) : BackgroundService
{
    private readonly ModerationOptions _options = options.Value;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!_options.WorkerEnabled)
        {
            logger.LogInformation("KiemDuyetWorker đang tắt (Moderation:WorkerEnabled = false).");
            return;
        }

        var interval = TimeSpan.FromSeconds(Math.Max(2, _options.WorkerIntervalSeconds));
        logger.LogInformation("KiemDuyetWorker bắt đầu chạy (nhịp {Seconds}s, lô {Batch}).", interval.TotalSeconds, _options.WorkerBatchSize);

        while (!stoppingToken.IsCancellationRequested)
        {
            var daXuLy = 0;
            try
            {
                using var scope = scopeFactory.CreateScope();
                var service = scope.ServiceProvider.GetRequiredService<KiemDuyetXuLyService>();
                daXuLy = await service.BLXuLyJobChoKiemDuyetAsync(stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Lỗi ngoài dự kiến trong vòng lặp KiemDuyetWorker.");
            }

            if (daXuLy == 0)
            {
                await Task.Delay(interval, stoppingToken);
            }
        }
    }
}
