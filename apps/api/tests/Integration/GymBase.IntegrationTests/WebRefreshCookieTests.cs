using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Base.Hosting;
using GymBase.Base.Hosting.Auth;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Hosting.Internal;

namespace GymBase.IntegrationTests;

/// <summary>Kênh web giữ refresh token trong cookie HttpOnly và chặn CSRF bằng Origin (docs/api/xac-thuc.md, mục 4.1).</summary>
public sealed class WebRefreshCookieTests : IAsyncLifetime
{
    private const string Auth = "/api/v1/web/auth";
    private const string Email = "web.cookie@gymbase.test";
    private const string Password = "Mk-thu-nghiem-1";

    private WebApplication _app = null!;
    private HttpClient _client = null!;

    public async Task InitializeAsync()
    {
        _app = await TestApp.StartAsync();
        _client = TestApp.WebClient(_app);
        var body = new { ho_ten = "Thử", email = Email, mat_khau = Password, dong_y_dieu_khoan = true };
        Assert.Equal(HttpStatusCode.OK, (await _client.PostAsJsonAsync($"{Auth}/register", body)).StatusCode);
    }

    public async Task DisposeAsync() => await _app.DisposeAsync();

    private async Task<HttpResponseMessage> Login()
    {
        var response = await _client.PostAsJsonAsync($"{Auth}/login", new { email = Email, mat_khau = Password });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return response;
    }

    private static async Task<string> AccessTokenOf(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("access_token").GetString()!;

    private static async Task<HttpResponseMessage> Post(HttpClient client, string path, string? cookie = null, string? accessToken = null)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, path);
        if (cookie is not null)
        {
            request.Headers.Add("Cookie", cookie);
        }

        if (accessToken is not null)
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        }

        return await client.SendAsync(request);
    }

    [Fact]
    public async Task Login_puts_the_refresh_token_only_in_a_protected_cookie()
    {
        var response = await Login();

        Assert.DoesNotContain("refresh", await response.Content.ReadAsStringAsync());
        var cookie = response.Headers.GetValues("Set-Cookie").Single().ToLowerInvariant();
        Assert.Contains("; httponly", cookie);
        Assert.Contains("; secure", cookie);
        Assert.Contains("; samesite=strict", cookie);
        Assert.Contains("; path=/api/v1/web/auth", cookie);
        Assert.DoesNotContain("domain=", cookie);

        var expires = DateTimeOffset.Parse(cookie.Split("expires=")[1].Split(';')[0]);
        Assert.InRange(expires - DateTimeOffset.UtcNow, TimeSpan.FromDays(29), TimeSpan.FromDays(31));
    }

    [Fact]
    public async Task Refresh_reads_and_rotates_the_cookie()
    {
        var first = TestApp.RefreshCookieOf(await Login());

        var response = await Post(_client, $"{Auth}/refresh", first);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.DoesNotContain("refresh", await response.Content.ReadAsStringAsync());
        var second = TestApp.RefreshCookieOf(response);
        Assert.NotEqual(first, second);
        Assert.Equal(HttpStatusCode.OK, (await Post(_client, $"{Auth}/refresh", second)).StatusCode);
    }

    [Fact]
    public async Task Refresh_ignores_a_token_sent_in_the_body()
    {
        var mobile = await _client.PostAsJsonAsync("/api/v1/mob/auth/login", new { email = Email, mat_khau = Password });
        var token = (await mobile.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("refresh_token").GetString();

        var response = await _client.PostAsJsonAsync($"{Auth}/refresh", new { refresh_token = token });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Refresh_without_a_cookie_gets_401() =>
        Assert.Equal(HttpStatusCode.Unauthorized, (await Post(_client, $"{Auth}/refresh")).StatusCode);

    [Theory]
    [InlineData(null)]
    [InlineData("null")]
    [InlineData("https://evil.example")]
    [InlineData("https://admin.gymbase.test.evil.example")]
    public async Task A_request_from_another_origin_is_refused_and_does_not_use_up_the_token(string? origin)
    {
        var login = await Login();
        var cookie = TestApp.RefreshCookieOf(login);
        var accessToken = await AccessTokenOf(login);
        using var other = origin is null ? _app.GetTestClient() : TestApp.WebClient(_app, origin);

        Assert.Equal(HttpStatusCode.Forbidden, (await Post(other, $"{Auth}/refresh", cookie)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await Post(other, $"{Auth}/logout", cookie, accessToken)).StatusCode);
        var body = new { email = Email, mat_khau = Password };
        Assert.Equal(HttpStatusCode.Forbidden, (await other.PostAsJsonAsync($"{Auth}/login", body)).StatusCode);

        Assert.Equal(HttpStatusCode.OK, (await Post(_client, $"{Auth}/refresh", cookie)).StatusCode);
    }

    [Fact]
    public async Task Logout_deletes_the_cookie_and_ends_the_session()
    {
        var login = await Login();
        var cookie = TestApp.RefreshCookieOf(login);

        var response = await Post(_client, $"{Auth}/logout", cookie, await AccessTokenOf(login));

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var deleted = response.Headers.GetValues("Set-Cookie").Single();
        Assert.StartsWith(cookie.Split('=')[0] + "=;", deleted);
        Assert.Contains("expires=Thu, 01 Jan 1970", deleted);
        Assert.Contains("path=/api/v1/web/auth", deleted);
        Assert.Equal(HttpStatusCode.Unauthorized, (await Post(_client, $"{Auth}/refresh", cookie)).StatusCode);
    }

    [Fact]
    public async Task Cors_lets_the_allowed_origin_send_cookies()
    {
        var response = await Login();

        Assert.Equal(["true"], response.Headers.GetValues("Access-Control-Allow-Credentials"));
        Assert.Equal([TestApp.AllowedOrigin], response.Headers.GetValues("Access-Control-Allow-Origin"));
    }

    /// <summary>Trang quản trị và trang người dùng gọi chung một API: đăng nhập trang này không được đè phiên của trang kia.</summary>
    [Fact]
    public void Each_origin_has_its_own_cookie() =>
        Assert.NotEqual(RefreshTokenCookie.NameFor("https://admin.gymbase.test"), RefreshTokenCookie.NameFor("https://gymbase.test"));

    [Theory]
    [InlineData("Development", "http", false)]
    [InlineData("Development", "https", true)]
    [InlineData("Production", "http", true)]
    public void Cookie_is_only_insecure_on_a_developer_machine_over_http(string environment, string scheme, bool secure)
    {
        var context = new DefaultHttpContext();
        context.Request.Scheme = scheme;
        context.Request.Headers.Origin = TestApp.AllowedOrigin;

        new RefreshTokenCookie(new HostingEnvironment { EnvironmentName = environment }).Write(context, "token", DateTime.UtcNow.AddDays(1));

        Assert.Equal(secure, context.Response.Headers.SetCookie.ToString().Contains("; secure"));
    }
}
