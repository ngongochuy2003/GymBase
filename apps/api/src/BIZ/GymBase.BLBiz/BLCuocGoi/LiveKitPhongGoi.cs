using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.ModuleContracts.CuocGoi;
using Microsoft.Extensions.Options;

namespace GymBase.BLBiz.BLCuocGoi;

// TODO(CALL): tạo phòng tường minh với max_participants và empty_timeout (CreateRoom; thử với LiveKit thật cho thấy phòng tự tạo không giới hạn người, giới hạn nhóm hiện chỉ do API giữ), và đổi sang gói .NET của LiveKit nếu #64 chốt dùng.
/// <summary>
/// <see cref="IPhongGoi"/> bằng LiveKit (ADR-5). Token ký tại chỗ (<see cref="LiveKitToken"/>); LiveKit tự tạo phòng khi người
/// đầu tiên vào, còn đóng phòng gọi API Twirp <c>DeleteRoom</c>.
/// </summary>
public sealed class LiveKitPhongGoi(HttpClient httpClient, IOptions<LiveKitOptions> options, TimeProvider timeProvider) : IPhongGoi
{
    public bool DoiChieuDuoc => true;

    public Task<ThongTinVaoPhong> TaoThongTinVaoAsync(Guid phongId, Guid taiKhoanId, TimeSpan hanSong, CancellationToken ct = default)
    {
        var cauHinh = options.Value;
        var now = timeProvider.GetUtcNow().UtcDateTime;
        var token = LiveKitToken.TaoVaoPhong(cauHinh.ApiKey, cauHinh.ApiSecret, phongId, taiKhoanId, now, hanSong);
        return Task.FromResult(new ThongTinVaoPhong(cauHinh.Url, token, now + hanSong));
    }

    public async Task DongPhongAsync(Guid phongId, CancellationToken ct = default)
    {
        // Phòng chưa từng được tạo (chưa ai vào) thì không có gì để đóng.
        using var response = await GoiAsync("DeleteRoom", new { room = phongId.ToString() }, null, ct);
    }

    public async Task<IReadOnlyCollection<Guid>> LayDanhSachPhongAsync(CancellationToken ct = default)
    {
        using var response = await GoiAsync("ListRooms", new { }, null, ct);
        var ket = await response.Content.ReadFromJsonAsync<JsonElement>(ct);
        return DocGuid(ket, "rooms", "name");
    }

    public async Task<IReadOnlyCollection<Guid>> LayNguoiTrongPhongAsync(Guid phongId, CancellationToken ct = default)
    {
        using var response = await GoiAsync("ListParticipants", new { room = phongId.ToString() }, phongId, ct);
        if (response.StatusCode == HttpStatusCode.NotFound)
        {
            return [];
        }

        var ket = await response.Content.ReadFromJsonAsync<JsonElement>(ct);
        return DocGuid(ket, "participants", "identity");
    }

    public async Task DuoiKhoiPhongAsync(Guid phongId, Guid taiKhoanId, CancellationToken ct = default)
    {
        using var response = await GoiAsync(
            "RemoveParticipant",
            new { room = phongId.ToString(), identity = taiKhoanId.ToString() },
            phongId,
            ct);
    }

    /// <summary>
    /// Gọi một hàm Twirp của RoomService. 404 (phòng hoặc người không có) trả nguyên cho người gọi xem xét; mã lỗi khác ném lỗi.
    /// </summary>
    private async Task<HttpResponseMessage> GoiAsync(string ham, object noiDung, Guid? phongId, CancellationToken ct)
    {
        var cauHinh = options.Value;
        var url = cauHinh.Url.Replace("wss://", "https://", StringComparison.OrdinalIgnoreCase)
            .Replace("ws://", "http://", StringComparison.OrdinalIgnoreCase)
            .TrimEnd('/');
        var now = timeProvider.GetUtcNow().UtcDateTime;
        using var request = new HttpRequestMessage(HttpMethod.Post, $"{url}/twirp/livekit.RoomService/{ham}")
        {
            Content = JsonContent.Create(noiDung),
        };
        request.Headers.Authorization = new AuthenticationHeaderValue(
            "Bearer",
            phongId is { } p
                ? LiveKitToken.TaoQuanTriPhong(cauHinh.ApiKey, cauHinh.ApiSecret, p, now)
                : LiveKitToken.TaoQuanTri(cauHinh.ApiKey, cauHinh.ApiSecret, now));
        var response = await httpClient.SendAsync(request, ct);
        if (response.StatusCode != HttpStatusCode.NotFound)
        {
            response.EnsureSuccessStatusCode();
        }

        return response;
    }

    private static List<Guid> DocGuid(JsonElement goc, string mang, string truong)
    {
        var ds = new List<Guid>();
        if (goc.ValueKind == JsonValueKind.Object && goc.TryGetProperty(mang, out var arr) && arr.ValueKind == JsonValueKind.Array)
        {
            foreach (var muc in arr.EnumerateArray())
            {
                if (muc.TryGetProperty(truong, out var ten) && Guid.TryParse(ten.GetString(), out var id))
                {
                    ds.Add(id);
                }
            }
        }

        return ds;
    }
}
