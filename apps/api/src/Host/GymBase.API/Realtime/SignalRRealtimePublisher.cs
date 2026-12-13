using GymBase.ModuleContracts.Realtime;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Logging;

namespace GymBase.API.Realtime;

/// <summary>Hiện thực <see cref="IRealtimePublisher"/> bằng SignalR; lỗi phát chỉ ghi log vì dữ liệu đã nằm trong MySQL.</summary>
public sealed class SignalRRealtimePublisher(IHubContext<RealtimeHub> hub, ILogger<SignalRRealtimePublisher> logger)
    : IRealtimePublisher
{
    public async Task PhatAsync(Guid taiKhoanId, string suKien, object duLieu, CancellationToken ct = default)
    {
        try
        {
            await hub.Clients.User(taiKhoanId.ToString()).SendAsync(suKien, duLieu, ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "Không phát được sự kiện {SuKien} tới tài khoản {TaiKhoanId}.", suKien, taiKhoanId);
        }
    }
}
