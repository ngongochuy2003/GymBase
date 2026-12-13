using System.Net;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using GymBase.API.Realtime;
using GymBase.Base.Auth;
using GymBase.Base.Hosting.Auth;
using GymBase.ModuleContracts.Realtime;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.Routing;
using Microsoft.AspNetCore.SignalR;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace GymBase.IntegrationTests;

/// <summary>Hub realtime qua pipeline thật: JWT trong query, gửi theo tài khoản. Nói giao thức JSON của SignalR trực tiếp qua WebSocket.</summary>
public sealed class RealtimeHubTests : IAsyncLifetime
{
    /// <summary>Ký tự kết thúc mỗi khung trong giao thức JSON của SignalR (record separator).</summary>
    private const char Separator = (char)0x1e;

    private WebApplication _app = null!;

    public async Task InitializeAsync() => _app = await TestApp.StartAsync();

    public async Task DisposeAsync() => await _app.DisposeAsync();

    private string TokenOf(Guid userId) => _app.Services.GetRequiredService<ITokenIssuer>()
        .CreateAccessToken(new AccessTokenRequest(userId, "test.user", AppRoles.User, TestApp.SeedSession(_app, userId, AppRoles.User)))
        .Token;

    private async Task<WebSocket> ConnectAsync(string token)
    {
        var client = _app.GetTestServer().CreateWebSocketClient();
        var socket = await client.ConnectAsync(
            new Uri($"ws://localhost{RealtimeExtensions.HubPath}?access_token={Uri.EscapeDataString(token)}"), CancellationToken.None);
        await SendAsync(socket, "{\"protocol\":\"json\",\"version\":1}");
        Assert.Equal("{}", await ReceiveAsync(socket));
        return socket;
    }

    private static Task SendAsync(WebSocket socket, string json) =>
        socket.SendAsync(Encoding.UTF8.GetBytes(json + Separator), WebSocketMessageType.Text, true, CancellationToken.None);

    /// <summary>Đọc một khung (kết thúc bằng ký tự phân cách); bỏ qua ping (type 6).</summary>
    private static async Task<string> ReceiveAsync(WebSocket socket)
    {
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(5));
        var buffer = new byte[4096];
        while (true)
        {
            var text = new StringBuilder();
            WebSocketReceiveResult result;
            do
            {
                result = await socket.ReceiveAsync(buffer, timeout.Token);
                text.Append(Encoding.UTF8.GetString(buffer, 0, result.Count));
            }
            while (!result.EndOfMessage);

            foreach (var frame in text.ToString().Split(Separator, StringSplitOptions.RemoveEmptyEntries))
            {
                if (JsonDocument.Parse(frame).RootElement.TryGetProperty("type", out var type) && type.GetInt32() == 6)
                {
                    continue;
                }

                return frame;
            }
        }
    }

    [Fact]
    public async Task Connection_without_token_is_rejected()
    {
        var response = await _app.GetTestClient().PostAsync(RealtimeExtensions.HubPath + "/negotiate?negotiateVersion=1", null);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Connection_with_garbage_token_is_rejected()
    {
        var response = await _app.GetTestClient()
            .PostAsync(RealtimeExtensions.HubPath + "/negotiate?negotiateVersion=1&access_token=khong-phai-jwt", null);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Token_in_query_is_accepted_only_on_hub_path()
    {
        var token = TokenOf(Guid.CreateVersion7());

        var onHub = await _app.GetTestClient().PostAsync(
            $"{RealtimeExtensions.HubPath}/negotiate?negotiateVersion=1&access_token={token}", null);
        var onApi = await _app.GetTestClient().GetAsync($"/api/v1/mob/ho-so/me?access_token={token}");

        Assert.Equal(HttpStatusCode.OK, onHub.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, onApi.StatusCode);
    }

    [Fact]
    public async Task Event_goes_to_every_connection_of_the_account_and_to_nobody_else()
    {
        var alice = Guid.CreateVersion7();
        var bob = Guid.CreateVersion7();
        using var alicePhone = await ConnectAsync(TokenOf(alice));
        using var aliceTablet = await ConnectAsync(TokenOf(alice));
        using var bobPhone = await ConnectAsync(TokenOf(bob));
        var publisher = _app.Services.GetRequiredService<IRealtimePublisher>();

        await publisher.PhatAsync(alice, "TinNhanMoi", new { thu_tu = 7 });
        await publisher.PhatAsync(bob, "DaDoc", new { moc = 1 });

        foreach (var socket in new[] { alicePhone, aliceTablet })
        {
            var message = JsonDocument.Parse(await ReceiveAsync(socket)).RootElement;
            Assert.Equal("TinNhanMoi", message.GetProperty("target").GetString());
            Assert.Equal(7, message.GetProperty("arguments")[0].GetProperty("thu_tu").GetInt32());
        }

        // Bob chỉ nhận sự kiện của Bob; sự kiện của Alice không lọt sang.
        var bobMessage = JsonDocument.Parse(await ReceiveAsync(bobPhone)).RootElement;
        Assert.Equal("DaDoc", bobMessage.GetProperty("target").GetString());
    }

    [Fact]
    public async Task Client_cannot_call_hub_methods_to_join_a_group()
    {
        using var socket = await ConnectAsync(TokenOf(Guid.CreateVersion7()));

        await SendAsync(socket, "{\"type\":1,\"invocationId\":\"1\",\"target\":\"AddToGroup\",\"arguments\":[\"hoi-thoai-1\"]}");

        var completion = JsonDocument.Parse(await ReceiveAsync(socket)).RootElement;
        Assert.Equal(3, completion.GetProperty("type").GetInt32());
        Assert.True(completion.TryGetProperty("error", out _));
    }

    [Fact]
    public void Hub_closes_when_token_expires_and_uses_15s_heartbeat_30s_timeout()
    {
        var global = _app.Services.GetRequiredService<IOptions<HubOptions>>().Value;
        var dispatcher = ((IEndpointRouteBuilder)_app).DataSources.SelectMany(s => s.Endpoints)
            .Select(e => e.Metadata.GetMetadata<HttpConnectionDispatcherOptions>())
            .First(o => o is not null)!;

        Assert.True(dispatcher.CloseOnAuthenticationExpiration);
        Assert.Equal(TimeSpan.FromSeconds(15), global.KeepAliveInterval);
        Assert.Equal(TimeSpan.FromSeconds(30), global.ClientTimeoutInterval);
    }

    [Fact]
    public void Technical_log_does_not_record_request_query()
    {
        var root = AppContext.BaseDirectory;
        while (!File.Exists(Path.Combine(root, "GymBase.slnx")))
        {
            root = Path.GetDirectoryName(root)!;
        }

        var settings = JsonDocument.Parse(File.ReadAllText(Path.Combine(root, "src/Host/GymBase.API/appsettings.json")));
        var level = settings.RootElement.GetProperty("Serilog").GetProperty("MinimumLevel").GetProperty("Override")
            .GetProperty("Microsoft.AspNetCore").GetString();

        // Dòng "Request starting ... ?access_token=" của ASP.NET Core ở mức Information; giữ Warning trở lên thì không ghi.
        Assert.Contains(level, new[] { "Warning", "Error", "Fatal" });
    }
}
