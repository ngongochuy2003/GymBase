using System.Collections.Concurrent;
using System.Diagnostics;
using System.Net;
using System.Net.Http.Headers;
using System.Text;
using GymBase.Base.Auth;
using GymBase.BLBiz.BLCuocGoi;
using GymBase.IntegrationTests.MySql;
using GymBase.ModuleContracts.CuocGoi;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.AspNetCore.Server.Kestrel.Core;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GymBase.IntegrationTests.LiveKit;

/// <summary>
/// Test chạy với LiveKit server THẬT (thay cho <c>FakePhongGoi</c>) và MySQL thật. Mặc định bị bỏ qua. Cần đủ các biến môi trường:
/// <c>GYMBASE_TEST_LIVEKIT</c> (địa chỉ signaling, ví dụ <c>ws://127.0.0.1:7880</c>), <c>GYMBASE_TEST_LIVEKIT_KEY</c>,
/// <c>GYMBASE_TEST_LIVEKIT_SECRET</c>, <c>GYMBASE_TEST_LIVEKIT_WEBHOOK</c> (<c>ip:cổng</c> mà test lắng nghe webhook; LiveKit phải
/// khai <c>webhook.urls</c> trỏ tới <c>http://ip:cổng/webhooks/livekit</c> với cùng khóa), <c>GYMBASE_TEST_LIVEKIT_NODE_MODULES</c>
/// (thư mục <c>node_modules</c> có <c>@livekit/rtc-node</c>, dùng cho client thay điện thoại ở <c>client/join.cjs</c>), cùng
/// <c>GYMBASE_TEST_MYSQL</c> (xem <see cref="MySqlThat"/>). Thêm <c>GYMBASE_TEST_LIVEKIT_CONTAINER</c> (tên container Docker của
/// LiveKit) thì chạy thêm bài dừng LiveKit. Cách dựng: docs/architecture/nhan-tin-goi-dien.md, mục 2.15.
/// </summary>
internal static class LiveKitThat
{
    public static string? Url { get; } = Environment.GetEnvironmentVariable("GYMBASE_TEST_LIVEKIT");

    public static string? Key { get; } = Environment.GetEnvironmentVariable("GYMBASE_TEST_LIVEKIT_KEY");

    public static string? Secret { get; } = Environment.GetEnvironmentVariable("GYMBASE_TEST_LIVEKIT_SECRET");

    public static string? Webhook { get; } = Environment.GetEnvironmentVariable("GYMBASE_TEST_LIVEKIT_WEBHOOK");

    public static string? NodeModules { get; } = Environment.GetEnvironmentVariable("GYMBASE_TEST_LIVEKIT_NODE_MODULES");

    public static string? Container { get; } = Environment.GetEnvironmentVariable("GYMBASE_TEST_LIVEKIT_CONTAINER");

    public static string? ThieuGi() =>
        new[] { (Url, "GYMBASE_TEST_LIVEKIT"), (Key, "GYMBASE_TEST_LIVEKIT_KEY"), (Secret, "GYMBASE_TEST_LIVEKIT_SECRET"),
                (Webhook, "GYMBASE_TEST_LIVEKIT_WEBHOOK"), (NodeModules, "GYMBASE_TEST_LIVEKIT_NODE_MODULES"),
                (MySqlThat.ChuoiKetNoi, MySqlThat.BienMoiTruong) }
            .FirstOrDefault(x => string.IsNullOrWhiteSpace(x.Item1)).Item2;
}

/// <summary><see cref="FactAttribute"/> chỉ chạy khi có LiveKit thật và MySQL thật (<see cref="LiveKitThat"/>).</summary>
public sealed class LiveKitFactAttribute : FactAttribute
{
    public LiveKitFactAttribute()
    {
        if (LiveKitThat.ThieuGi() is { } thieu)
        {
            Skip = $"Cần LiveKit và MySQL thật: thiếu biến môi trường {thieu}.";
        }
    }
}

/// <summary>Như <see cref="LiveKitFactAttribute"/>, thêm cần <c>GYMBASE_TEST_LIVEKIT_CONTAINER</c> để dừng và bật lại LiveKit.</summary>
public sealed class LiveKitDungFactAttribute : FactAttribute
{
    public LiveKitDungFactAttribute()
    {
        if (LiveKitThat.ThieuGi() is { } thieu)
        {
            Skip = $"Cần LiveKit và MySQL thật: thiếu biến môi trường {thieu}.";
        }
        else if (string.IsNullOrWhiteSpace(LiveKitThat.Container))
        {
            Skip = "Cần biến môi trường GYMBASE_TEST_LIVEKIT_CONTAINER để dừng LiveKit.";
        }
    }
}

/// <summary>Một webhook LiveKit đã gọi vào API trong test, cùng mã HTTP API trả lại.</summary>
public sealed record WebhookDaNhan(string Loai, Guid? PhongId, Guid? TaiKhoanId, string Authorization, string Than, int MaTraLai);

/// <summary>Client thay điện thoại: tiến trình node chạy <c>client/join.cjs</c> vào một phòng LiveKit bằng một token.</summary>
internal sealed class KhachLiveKit : IDisposable
{
    private readonly Process _process;
    private readonly ConcurrentQueue<string> _dong = new();

    private KhachLiveKit(Process process)
    {
        _process = process;
        process.OutputDataReceived += (_, e) =>
        {
            if (e.Data is { } d && (d.StartsWith("JOINED") || d.StartsWith("DISCONNECTED") || d.StartsWith("ERROR")
                || d.StartsWith("RECONNECT") || d.StartsWith("LEFT")))
            {
                _dong.Enqueue(d);
            }
        };
        process.BeginOutputReadLine();
    }

    public IReadOnlyList<string> Dong => [.. _dong];

    public static KhachLiveKit Vao(string url, string token)
    {
        var script = Path.Combine(AppContext.BaseDirectory, "LiveKit", "client", "join.cjs");
        var psi = new ProcessStartInfo("node") { RedirectStandardInput = true, RedirectStandardOutput = true, UseShellExecute = false };
        psi.ArgumentList.Add(script);
        psi.ArgumentList.Add(url);
        psi.ArgumentList.Add(token);
        psi.Environment["NODE_PATH"] = LiveKitThat.NodeModules;
        return new KhachLiveKit(Process.Start(psi)!);
    }

    public async Task<bool> ChoDongAsync(string batDau, int giay = 20)
    {
        var han = DateTime.UtcNow.AddSeconds(giay);
        while (DateTime.UtcNow < han)
        {
            if (_dong.Any(d => d.StartsWith(batDau)))
            {
                return true;
            }

            await Task.Delay(100);
        }

        return false;
    }

    public async Task RoiAsync()
    {
        await _process.StandardInput.WriteLineAsync("leave");
        await _process.StandardInput.FlushAsync();
        await ChoDongAsync("DISCONNECTED"); // client thoát ngay khi thấy sự kiện ngắt, nên không chờ dòng LEFT
    }

    /// <summary>Giết tiến trình, không báo gì với LiveKit: như điện thoại mất mạng hay bị tắt nguồn.</summary>
    public void Dut()
    {
        if (!_process.HasExited)
        {
            _process.Kill(entireProcessTree: true);
        }
    }

    public void Dispose()
    {
        Dut();
        _process.Dispose();
    }
}

/// <summary>
/// API chạy trên TestServer với <c>LiveKitPhongGoi</c> thật trỏ vào LiveKit thật, repository EF trên MySQL thật, và một Kestrel nhỏ
/// nhận webhook của LiveKit rồi chuyển nguyên byte và header vào endpoint <c>/webhooks/livekit</c> của app (ghi lại để test xem).
/// </summary>
public sealed class LiveKitFixture : IAsyncLifetime
{
    public const int MatKetNoiGiay = 3;
    public const int ChoPhongGiay = 2;
    public const int NguoiToiDaThoaiNhom = 3;

    private WebApplication? _webhookApp;
    private readonly ConcurrentQueue<WebhookDaNhan> _webhook = new();

    public WebApplication App { get; private set; } = null!;

    public IReadOnlyList<WebhookDaNhan> Webhooks => [.. _webhook];

    public string Url => LiveKitThat.Url!;

    public async Task InitializeAsync()
    {
        if (LiveKitThat.ThieuGi() is not null)
        {
            return;
        }

        await MySqlThat.SanSangAsync();
        App = await TestApp.StartAsync(
            MySqlThat.ChuoiKetNoi,
            services =>
            {
                services.Configure<LiveKitOptions>(o =>
                {
                    o.Url = LiveKitThat.Url!;
                    o.ApiKey = LiveKitThat.Key!;
                    o.ApiSecret = LiveKitThat.Secret!;
                });
                services.Configure<CuocGoiOptions>(o =>
                {
                    o.MatKetNoiToiDaGiay = MatKetNoiGiay;
                    o.ChoPhongXuatHienGiay = ChoPhongGiay;
                    o.NguoiToiDaGoiThoaiNhom = NguoiToiDaThoaiNhom;
                });
                services.AddHttpClient<IPhongGoi, LiveKitPhongGoi>(c => c.Timeout = TimeSpan.FromSeconds(10));
            });
        await BatWebhookAsync();
    }

    public async Task DisposeAsync()
    {
        if (_webhookApp is not null)
        {
            await _webhookApp.DisposeAsync();
        }

        if (App is not null)
        {
            await App.DisposeAsync();
        }
    }

    private async Task BatWebhookAsync()
    {
        var builder = WebApplication.CreateSlimBuilder();
        builder.Logging.ClearProviders();
        var phan = LiveKitThat.Webhook!.Split(':');
        builder.WebHost.ConfigureKestrel(k => k.Listen(IPAddress.Parse(phan[0]), int.Parse(phan[1])));
        _webhookApp = builder.Build();
        _webhookApp.MapPost("/webhooks/livekit", async (HttpRequest request) =>
        {
            using var bo = new MemoryStream();
            await request.Body.CopyToAsync(bo);
            var than = bo.ToArray();
            var authorization = request.Headers.Authorization.ToString();
            using var chuyen = new HttpRequestMessage(HttpMethod.Post, "/webhooks/livekit") { Content = new ByteArrayContent(than) };
            chuyen.Headers.TryAddWithoutValidation("Authorization", authorization);
            using var tra = await App.GetTestClient().SendAsync(chuyen);
            var suKien = LiveKitWebhook.Doc(than);
            _webhook.Enqueue(new WebhookDaNhan(
                suKien?.Loai ?? "?", suKien?.PhongId, suKien?.TaiKhoanId, authorization, Encoding.UTF8.GetString(than), (int)tra.StatusCode));
            return Results.StatusCode((int)tra.StatusCode);
        });
        await _webhookApp.StartAsync();
    }

    public IServiceScope Scope() => App.Services.CreateScope();

    public IPhongGoi PhongGoi => App.Services.GetRequiredService<IPhongGoi>();

    public async Task<HttpClient> ClientAsync(Guid taiKhoanId)
    {
        var phien = await MySqlDuLieuMau.PhienAsync(taiKhoanId);
        var token = App.Services.GetRequiredService<ITokenIssuer>()
            .CreateAccessToken(new AccessTokenRequest(taiKhoanId, "test.user", "User", phien));
        var client = App.GetTestClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token.Token);
        return client;
    }

    public static async Task<bool> ChoAsync(Func<Task<bool>> dieuKien, int giay = 30)
    {
        var han = DateTime.UtcNow.AddSeconds(giay);
        while (DateTime.UtcNow < han)
        {
            if (await dieuKien())
            {
                return true;
            }

            await Task.Delay(250);
        }

        return await dieuKien();
    }

    public bool CoWebhook(string loai, Guid phongId, Guid? taiKhoanId = null) =>
        _webhook.Any(w => w.Loai == loai && w.PhongId == phongId && (taiKhoanId is null || w.TaiKhoanId == taiKhoanId));

    public static async Task<string> LenhDockerAsync(params string[] args)
    {
        var psi = new ProcessStartInfo("docker") { RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false };
        foreach (var a in args)
        {
            psi.ArgumentList.Add(a);
        }

        using var p = Process.Start(psi)!;
        var ra = await p.StandardOutput.ReadToEndAsync();
        await p.WaitForExitAsync();
        return ra;
    }
}

[CollectionDefinition("LiveKit", DisableParallelization = true)]
public sealed class LiveKitCollection : ICollectionFixture<LiveKitFixture>;
