using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace GymBase.API.Realtime;

/// <summary>
/// Hub realtime tại <see cref="RealtimeExtensions.HubPath"/>. Cố ý không có method nào cho client gọi: mọi thay đổi đi qua REST,
/// server chỉ đẩy sự kiện theo tài khoản (<see cref="SignalRRealtimePublisher"/>), và client không tự xin vào nhóm.
/// </summary>
[Authorize]
public sealed class RealtimeHub : Hub;
