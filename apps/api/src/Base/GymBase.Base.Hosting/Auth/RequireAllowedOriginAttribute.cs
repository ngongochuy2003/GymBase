using GymBase.Base.Exceptions;
using Microsoft.AspNetCore.Cors.Infrastructure;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace GymBase.Base.Hosting.Auth;

/// <summary>
/// Chống CSRF cho endpoint dùng cookie: request ghi (khác GET, HEAD, OPTIONS) phải có header <c>Origin</c> thuộc danh sách
/// <c>Cors:AllowedOrigins</c>, không thì 403. CORS một mình không đủ vì chỉ chặn trang lạ đọc phản hồi, request vẫn chạy.
/// </summary>
[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method)]
public sealed class RequireAllowedOriginAttribute : Attribute, IAuthorizationFilter
{
    public void OnAuthorization(AuthorizationFilterContext context)
    {
        var request = context.HttpContext.Request;
        if (HttpMethods.IsGet(request.Method) || HttpMethods.IsHead(request.Method) || HttpMethods.IsOptions(request.Method))
        {
            return;
        }

        var cors = context.HttpContext.RequestServices.GetRequiredService<IOptions<CorsOptions>>().Value;
        var origin = request.Headers.Origin.ToString();
        if (origin.Length == 0 || cors.GetPolicy(cors.DefaultPolicyName)?.IsOriginAllowed(origin) != true)
        {
            throw new ForbiddenException("Nguồn gọi không được phép.");
        }
    }
}
