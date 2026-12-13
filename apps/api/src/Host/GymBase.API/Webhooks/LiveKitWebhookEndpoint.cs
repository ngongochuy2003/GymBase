using GymBase.BLBiz.BLCuocGoi;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace GymBase.API.Webhooks;

public static class LiveKitWebhookEndpoint
{
    /// <summary>
    /// <c>POST /webhooks/livekit</c>: LiveKit gọi, không đi qua JWT người dùng (<c>AllowAnonymous</c>); chữ ký trên thân request được
    /// xác thực trong BL. Đọc thân thô vì chữ ký tính trên đúng các byte LiveKit gửi.
    /// </summary>
    public static IEndpointRouteBuilder MapLiveKitWebhook(this IEndpointRouteBuilder app)
    {
        app.MapPost(
                "/webhooks/livekit",
                async (HttpRequest request, LiveKitWebhookService service, CancellationToken cancellationToken) =>
                {
                    using var bo = new MemoryStream();
                    await request.Body.CopyToAsync(bo, cancellationToken);
                    await service.BLXuLyAsync(request.Headers.Authorization.ToString(), bo.ToArray(), cancellationToken);
                    return Results.Ok();
                })
            .AllowAnonymous();
        return app;
    }
}
