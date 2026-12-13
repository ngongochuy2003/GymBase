using GymBase.Base.Hosting.Auth;
using GymBase.ModuleContracts.Realtime;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.DependencyInjection;

namespace GymBase.API.Realtime;

/// <summary>Đăng ký và map hub realtime (docs/architecture/nhan-tin-goi-dien.md, mục 2.7).</summary>
public static class RealtimeExtensions
{
    /// <summary>Đường hub; JWT (query <c>access_token</c>) và nginx dựa vào tiền tố <see cref="AuthenticationExtensions.HubPathPrefix"/>.</summary>
    public const string HubPath = AuthenticationExtensions.HubPathPrefix + "realtime";

    public static readonly TimeSpan KeepAlive = TimeSpan.FromSeconds(15);

    public static readonly TimeSpan ClientTimeout = TimeSpan.FromSeconds(30);

    /// <summary>Đăng ký SignalR, cách xác định tài khoản nhận (claim <c>sub</c>) và <see cref="IRealtimePublisher"/>.</summary>
    public static IServiceCollection AddAppRealtime(this IServiceCollection services)
    {
        services.AddSignalR(options =>
        {
            options.KeepAliveInterval = KeepAlive;
            options.ClientTimeoutInterval = ClientTimeout;
        });
        services.AddSingleton<IUserIdProvider, SubUserIdProvider>();
        services.AddSingleton<IRealtimePublisher, SignalRRealtimePublisher>();
        return services;
    }

    /// <summary>Map hub. Access token hết hạn thì server đóng kết nối; app lấy token mới rồi kết nối lại.</summary>
    public static IEndpointConventionBuilder MapAppRealtime(this IEndpointRouteBuilder endpoints) =>
        endpoints.MapHub<RealtimeHub>(HubPath, options => options.CloseOnAuthenticationExpiration = true);
}
