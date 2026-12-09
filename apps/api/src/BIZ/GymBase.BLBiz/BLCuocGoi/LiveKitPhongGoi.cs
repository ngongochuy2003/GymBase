using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using GymBase.ModuleContracts.CuocGoi;
using Microsoft.Extensions.Options;

namespace GymBase.BLBiz.BLCuocGoi;

// TODO(CALL): tạo phòng tường minh với max_participants và empty_timeout (CreateRoom), và đổi sang gói .NET của LiveKit nếu #64 chốt dùng.
/// <summary>
/// <see cref="IPhongGoi"/> bằng LiveKit (ADR-5). Token ký tại chỗ (<see cref="LiveKitToken"/>); LiveKit tự tạo phòng khi người
/// đầu tiên vào, còn đóng phòng gọi API Twirp <c>DeleteRoom</c>.
/// </summary>
public sealed class LiveKitPhongGoi(HttpClient httpClient, IOptions<LiveKitOptions> options, TimeProvider timeProvider) : IPhongGoi
{
    public Task<ThongTinVaoPhong> TaoThongTinVaoAsync(Guid phongId, Guid taiKhoanId, TimeSpan hanSong, CancellationToken ct = default)
    {
        var cauHinh = options.Value;
        var now = timeProvider.GetUtcNow().UtcDateTime;
        var token = LiveKitToken.TaoVaoPhong(cauHinh.ApiKey, cauHinh.ApiSecret, phongId, taiKhoanId, now, hanSong);
        return Task.FromResult(new ThongTinVaoPhong(cauHinh.Url, token, now + hanSong));
    }

    public async Task DongPhongAsync(Guid phongId, CancellationToken ct = default)
    {
        var cauHinh = options.Value;
        var url = cauHinh.Url.Replace("wss://", "https://", StringComparison.OrdinalIgnoreCase)
            .Replace("ws://", "http://", StringComparison.OrdinalIgnoreCase)
            .TrimEnd('/');
        using var request = new HttpRequestMessage(HttpMethod.Post, $"{url}/twirp/livekit.RoomService/DeleteRoom")
        {
            Content = JsonContent.Create(new { room = phongId.ToString() }),
        };
        request.Headers.Authorization = new AuthenticationHeaderValue(
            "Bearer",
            LiveKitToken.TaoQuanTri(cauHinh.ApiKey, cauHinh.ApiSecret, timeProvider.GetUtcNow().UtcDateTime));
        using var response = await httpClient.SendAsync(request, ct);
        // Phòng chưa từng được tạo (chưa ai vào) thì không có gì để đóng.
        if (response.StatusCode != HttpStatusCode.NotFound)
        {
            response.EnsureSuccessStatusCode();
        }
    }
}
