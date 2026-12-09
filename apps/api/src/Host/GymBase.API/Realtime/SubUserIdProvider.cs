using GymBase.Base.Hosting.Auth;
using Microsoft.AspNetCore.SignalR;

namespace GymBase.API.Realtime;

/// <summary>Định danh người nhận là <c>tai_khoan_id</c> trong claim <c>sub</c> (JWT tắt MapInboundClaims nên không có NameIdentifier).</summary>
public sealed class SubUserIdProvider : IUserIdProvider
{
    public string? GetUserId(HubConnectionContext connection) =>
        connection.User.FindFirst(JwtClaimNames.Subject)?.Value;
}
