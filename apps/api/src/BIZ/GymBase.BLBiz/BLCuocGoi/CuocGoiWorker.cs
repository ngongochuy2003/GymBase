using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GymBase.BLBiz.BLCuocGoi;

/// <summary>
/// Mỗi vài giây (<see cref="CuocGoiOptions.ChuKyWorkerGiay"/>) chuyển cuộc gọi quá hạn đổ chuông thành cuộc gọi nhỡ
/// (<see cref="CuocGoiService.BLXuLyQuaHanAsync"/>) và kết thúc cuộc gọi có người mất kết nối quá hạn
/// (<see cref="CuocGoiDoiChieuService.BLXuLyMatKetNoiAsync"/>); mỗi <see cref="CuocGoiOptions.ChuKyDoiChieuGiay"/> giây đối chiếu
/// cuộc gọi đang nói với danh sách phòng của LiveKit (<see cref="CuocGoiDoiChieuService.BLDoiChieuPhongAsync"/>). Mỗi việc lỗi chỉ
/// ghi log, không chặn việc khác và không làm sập host; lượt sau thử lại.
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
        var chuKyDoiChieu = TimeSpan.FromSeconds(options.Value.ChuKyDoiChieuGiay);
        DateTimeOffset? lanDoiChieuCuoi = null;
        while (!stoppingToken.IsCancellationRequested)
        {
            var now = timeProvider.GetUtcNow();
            var denLuotDoiChieu = lanDoiChieuCuoi is null || now - lanDoiChieuCuoi >= chuKyDoiChieu;
            if (denLuotDoiChieu)
            {
                lanDoiChieuCuoi = now;
            }

            await ChayAsync("cuộc gọi quá hạn đổ chuông", (sp, ct) => sp.GetRequiredService<CuocGoiService>().BLXuLyQuaHanAsync(ct), stoppingToken);
            await ChayAsync("cuộc gọi mất kết nối", (sp, ct) => sp.GetRequiredService<CuocGoiDoiChieuService>().BLXuLyMatKetNoiAsync(ct), stoppingToken);
            if (denLuotDoiChieu)
            {
                await ChayAsync("đối chiếu phòng LiveKit", (sp, ct) => sp.GetRequiredService<CuocGoiDoiChieuService>().BLDoiChieuPhongAsync(ct), stoppingToken);
            }

            await Task.Delay(chuKy, timeProvider, stoppingToken);
        }
    }

    private async Task ChayAsync(string viec, Func<IServiceProvider, CancellationToken, Task<int>> hanhDong, CancellationToken stoppingToken)
    {
        try
        {
            await using var scope = scopeFactory.CreateAsyncScope();
            await hanhDong(scope.ServiceProvider, stoppingToken);
        }
        catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
        {
            logger.LogError(ex, "Lượt xử lý {Viec} lỗi; thử lại ở lượt sau.", viec);
        }
    }
}
