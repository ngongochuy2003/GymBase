using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Hosting;

namespace GymBase.Base.Hosting.Auth;

/// <summary>
/// Cookie giữ refresh token của kênh web (docs/api/xac-thuc.md, mục 4.1). <c>HttpOnly</c> nên JavaScript, kể cả mã chèn qua
/// XSS, không đọc được; chỉ gửi kèm các endpoint xác thực của web.
/// </summary>
public sealed class RefreshTokenCookie(IHostEnvironment environment)
{
    private const string NamePrefix = "gymbase_rt_";

    private const string CookiePath = $"/api/v1/{ApiChannel.Web}/auth";

    /// <summary>
    /// Mỗi origin một cookie: trang quản trị và trang người dùng gọi chung một API nên cùng tên thì đăng nhập trang này sẽ
    /// ghi đè phiên của trang kia. Origin do trình duyệt đặt, script trong trang không giả được.
    /// </summary>
    public static string NameFor(string origin) =>
        NamePrefix + Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(origin)))[..12];

    public string? Read(HttpRequest request) =>
        request.Cookies.TryGetValue(NameFor(OriginOf(request)), out var token) && token.Length > 0 ? token : null;

    /// <param name="expiresAt">Hạn của refresh token (UTC), để cookie hết hạn cùng lúc với phiên.</param>
    public void Write(HttpContext context, string refreshToken, DateTime expiresAt)
    {
        var options = Options(context.Request);
        options.Expires = new DateTimeOffset(DateTime.SpecifyKind(expiresAt, DateTimeKind.Utc));
        context.Response.Cookies.Append(NameFor(OriginOf(context.Request)), refreshToken, options);
    }

    public void Delete(HttpContext context) =>
        context.Response.Cookies.Delete(NameFor(OriginOf(context.Request)), Options(context.Request));

    private CookieOptions Options(HttpRequest request) => new()
    {
        HttpOnly = true,
        // Chỉ nới ở Development chạy http, vì Safari không nhận cookie Secure từ http://localhost.
        Secure = request.IsHttps || !environment.IsDevelopment(),
        SameSite = SameSiteMode.Strict,
        Path = CookiePath,
        IsEssential = true,
    };

    private static string OriginOf(HttpRequest request) => request.Headers.Origin.ToString();
}
