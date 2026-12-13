using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace GymBase.BLBiz.BLCuocGoi;

/// <summary>
/// Ký access token của LiveKit (JWT HS256) tại chỗ, không cần gói ngoài. Token vào phòng chỉ có quyền <c>roomJoin</c> đúng một
/// phòng; token quản trị chỉ để gọi API phòng của chính server mình và không bao giờ trả cho app.
/// </summary>
public static class LiveKitToken
{
    public static string TaoVaoPhong(string apiKey, string apiSecret, Guid phongId, Guid taiKhoanId, DateTime now, TimeSpan hanSong) =>
        Ky(
            apiKey,
            apiSecret,
            taiKhoanId.ToString(),
            now,
            hanSong,
            new JsonObject
            {
                ["room"] = phongId.ToString(),
                ["roomJoin"] = true,
                ["canPublish"] = true,
                ["canSubscribe"] = true,
            });

    /// <summary>Token ngắn hạn cho lệnh gọi API phòng của server không gắn với phòng nào (xóa phòng, liệt kê phòng).</summary>
    public static string TaoQuanTri(string apiKey, string apiSecret, DateTime now) =>
        Ky(
            apiKey,
            apiSecret,
            "gymbase-api",
            now,
            TimeSpan.FromMinutes(1),
            new JsonObject { ["roomCreate"] = true, ["roomList"] = true });

    /// <summary>Token ngắn hạn quản trị đúng một phòng (liệt kê người, đuổi người).</summary>
    public static string TaoQuanTriPhong(string apiKey, string apiSecret, Guid phongId, DateTime now) =>
        Ky(
            apiKey,
            apiSecret,
            "gymbase-api",
            now,
            TimeSpan.FromMinutes(1),
            new JsonObject { ["room"] = phongId.ToString(), ["roomAdmin"] = true });

    private static string Ky(string apiKey, string apiSecret, string identity, DateTime now, TimeSpan hanSong, JsonObject video)
    {
        var nbf = new DateTimeOffset(DateTime.SpecifyKind(now, DateTimeKind.Utc)).ToUnixTimeSeconds();
        var payload = new JsonObject
        {
            ["iss"] = apiKey,
            ["sub"] = identity,
            ["nbf"] = nbf,
            ["exp"] = nbf + (long)hanSong.TotalSeconds,
            ["video"] = video,
        };
        var dau = Base64Url(Encoding.UTF8.GetBytes("""{"alg":"HS256","typ":"JWT"}"""));
        var than = Base64Url(Encoding.UTF8.GetBytes(payload.ToJsonString(new JsonSerializerOptions())));
        var chuKy = HMACSHA256.HashData(Encoding.UTF8.GetBytes(apiSecret), Encoding.ASCII.GetBytes($"{dau}.{than}"));
        return $"{dau}.{than}.{Base64Url(chuKy)}";
    }

    private static string Base64Url(byte[] data) =>
        Convert.ToBase64String(data).TrimEnd('=').Replace('+', '-').Replace('/', '_');
}
