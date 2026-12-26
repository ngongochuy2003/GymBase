using GymBase.DLThongBao.Contract;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GymBase.BLThongBao.BLDayThongBao;

/// <summary>
/// Quét và đẩy thông báo chờ gửi định kỳ trong host API. Chạy hai luồng độc lập, chat và các loại còn lại (nhắc lịch...), để chat
/// dồn không làm trễ nhắc. Còn việc thì làm tiếp ngay, hết việc mới chờ lượt sau.
/// </summary>
public sealed class ThongBaoDayWorker(
    IServiceScopeFactory scopeFactory,
    IOptions<ThongBaoOptions> options,
    ILogger<ThongBaoDayWorker> logger) : BackgroundService
{
    protected override Task ExecuteAsync(CancellationToken stoppingToken) =>
        Task.WhenAll(ChayLuongAsync(LuongThongBao.Chat, stoppingToken), ChayLuongAsync(LuongThongBao.Khac, stoppingToken));

    /// <summary>Một luồng ném lỗi ngoài dự kiến chỉ được log, không làm luồng kia chết theo qua Task.WhenAll.</summary>
    private async Task ChayLuongAsync(LuongThongBao luong, CancellationToken stoppingToken)
    {
        try
        {
            await VongLapLuongAsync(luong, stoppingToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogCritical(ex, "Luồng đẩy thông báo ({Luong}) dừng vì lỗi ngoài dự kiến.", luong);
        }
    }

    private async Task VongLapLuongAsync(LuongThongBao luong, CancellationToken stoppingToken)
    {
        var interval = TimeSpan.FromSeconds(Math.Max(1, options.Value.IntervalSeconds));
        using var timer = new PeriodicTimer(interval);
        do
        {
            try
            {
                int daXuLy;
                do
                {
                    await using var scope = scopeFactory.CreateAsyncScope();
                    daXuLy = await scope.ServiceProvider.GetRequiredService<ThongBaoDayService>().BLDayThongBaoChoGuiAsync(luong, stoppingToken);
                }
                while (daXuLy > 0 && !stoppingToken.IsCancellationRequested);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Lượt đẩy thông báo ({Luong}) lỗi; thử lại ở lượt sau.", luong);
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
