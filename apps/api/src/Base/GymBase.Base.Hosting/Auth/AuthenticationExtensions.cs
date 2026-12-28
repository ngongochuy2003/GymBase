using System.Threading.RateLimiting;
using GymBase.Base.Auth;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;

namespace GymBase.Base.Hosting.Auth;

public static class AuthenticationExtensions
{
    /// <summary>Tên chính sách giới hạn số lần gọi cho các endpoint nhạy cảm như đăng nhập.</summary>
    public const string AuthRateLimitPolicy = "auth";

    /// <summary>Giới hạn tìm kiếm theo tài khoản.</summary>
    public const string TimKiemRateLimitPolicy = "tim-kiem";

    private const int TimKiemRequestsPerMinute = 60;

    private const int AuthRequestsPerMinute = 20;

    /// <summary>Tiền tố đường hub. WebSocket không gửi được header nên chỉ các đường này được đưa token qua query.</summary>
    public const string HubPathPrefix = "/hubs/";

    /// <summary>Lấy token từ query <c>access_token</c> cho request tới hub, khi request không mang header Authorization.</summary>
    private static Task ReadHubTokenAsync(MessageReceivedContext context)
    {
        var request = context.Request;
        if (request.Path.StartsWithSegments(HubPathPrefix.TrimEnd('/'))
            && string.IsNullOrEmpty(request.Headers.Authorization)
            && request.Query.TryGetValue("access_token", out var token)
            && !string.IsNullOrEmpty(token))
        {
            context.Token = token;
        }

        return Task.CompletedTask;
    }

    /// <summary>
    /// Chữ ký và hạn của token đã đúng; còn phải kiểm tra phiên của token chưa bị thu hồi và tài khoản chưa bị khóa,
    /// nếu không token cũ vẫn dùng được tới khi hết hạn (15 phút) sau đăng xuất hoặc khóa tài khoản.
    /// </summary>
    private static async Task ValidateSessionAsync(TokenValidatedContext context)
    {
        var principal = context.Principal;
        var valid = Guid.TryParse(principal?.FindFirst(JwtClaimNames.Subject)?.Value, out var userId)
            && Guid.TryParse(principal.FindFirst(JwtClaimNames.Session)?.Value, out var sessionId)
            && await context.HttpContext.RequestServices.GetRequiredService<IPhienHieuLucProvider>()
                .BLKiemTraConHieuLucAsync(sessionId, userId, context.HttpContext.RequestAborted);

        if (!valid)
        {
            context.Fail("Phiên đăng nhập không còn hiệu lực.");
        }
    }

    /// <summary>
    /// Kiểm tra JWT, đặt mặc định mọi endpoint phải đăng nhập, đăng ký cấp token và giới hạn số lần gọi.
    /// Endpoint công khai phải ghi rõ <c>[AllowAnonymous]</c>.
    /// </summary>
    public static IServiceCollection AddAppAuthentication(this IServiceCollection services, IConfiguration configuration)
    {
        var settings = JwtSettings.From(configuration);

        services.AddSingleton(settings);
        services.AddSingleton<ITokenIssuer, JwtTokenIssuer>();
        services.AddSingleton<IGoogleIdTokenVerifier, GoogleIdTokenVerifier>();
        services.AddSingleton<RefreshTokenCookie>();
        services.AddSingleton<IBaoMatBiMat, AesBaoMatBiMat>();

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(options =>
        {
            options.MapInboundClaims = false;
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidIssuer = settings.Issuer,
                ValidateAudience = true,
                ValidAudience = settings.Audience,
                ValidateLifetime = true,
                RequireExpirationTime = true,
                RequireSignedTokens = true,
                ValidateIssuerSigningKey = true,
                IssuerSigningKey = new SymmetricSecurityKey(settings.SigningKey),
                ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
                ValidTypes = [JwtSettings.TokenType],
                ClockSkew = TimeSpan.FromSeconds(30),
                NameClaimType = JwtClaimNames.UserName,
                RoleClaimType = JwtClaimNames.Role,
            };
            options.Events = new JwtBearerEvents
            {
                OnMessageReceived = ReadHubTokenAsync,
                OnTokenValidated = ValidateSessionAsync,
            };
        });

        // Policy theo hồ sơ cần IQuyenHanProvider (BLBiz đăng ký); chỉ được gọi khi endpoint dùng policy đó.
        services.AddScoped<IAuthorizationHandler, QuyenHanHandler>();
        services.AddAuthorizationBuilder()
            .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build())
            .AddPolicy(AppPolicies.RequireAdmin, policy => policy.RequireRole(AppRoles.Admin))
            .AddPolicy(AppPolicies.RequireProfile, policy => policy.RequireAuthenticatedUser()
                .AddRequirements(new QuyenHanRequirement(AppPolicies.RequireProfile)))
            .AddPolicy(AppPolicies.RequirePtProfile, policy => policy.RequireAuthenticatedUser()
                .AddRequirements(new QuyenHanRequirement(AppPolicies.RequirePtProfile)))
            .AddPolicy(AppPolicies.RequireVerifiedPt, policy => policy.RequireAuthenticatedUser()
                .AddRequirements(new QuyenHanRequirement(AppPolicies.RequireVerifiedPt)));

        // Rate limit theo IP: sau nginx IP thật lấy từ X-Forwarded-For nhờ UseForwardedHeaders (AppApiExtensions).
        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.AddPolicy(AuthRateLimitPolicy, context => RateLimitPartition.GetFixedWindowLimiter(
                context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = AuthRequestsPerMinute,
                    Window = TimeSpan.FromMinutes(1),
                    QueueLimit = 0,
                }));
            options.AddPolicy(TimKiemRateLimitPolicy, context => RateLimitPartition.GetFixedWindowLimiter(
                context.User.FindFirst(JwtClaimNames.Subject)?.Value ?? "unknown",
                _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = TimKiemRequestsPerMinute,
                    Window = TimeSpan.FromMinutes(1),
                    QueueLimit = 0,
                }));
        });

        return services;
    }
}
