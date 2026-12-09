using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace GymBase.BLBiz.BLCuocGoi;

/// <summary>Sự kiện webhook của LiveKit sau khi đã xác thực, chỉ giữ phần dùng đến. Id không phải Guid thì là null.</summary>
public sealed record SuKienLiveKit(string Loai, Guid? PhongId, Guid? TaiKhoanId, DateTime? Luc);

// TODO(CALL): định dạng thân JSON và header Authorization đã thử với LiveKit 1.13 thật trên máy dev (LiveKit/LiveKitWebhookTests); còn thử webhook qua mạng thật tới API trên VPS, khai webhook.urls ở LiveKit trên VPS (#81).
/// <summary>
/// Xác thực và đọc webhook của LiveKit. LiveKit ký thân request bằng JWT HS256 (cùng khóa API) đặt ở header
/// <c>Authorization</c>, claim <c>sha256</c> là băm base64 của thân.
/// </summary>
public static class LiveKitWebhook
{
    public static bool XacThuc(string? authorization, byte[] than, string apiKey, string apiSecret, DateTime now)
    {
        if (string.IsNullOrWhiteSpace(authorization) || string.IsNullOrEmpty(apiSecret))
        {
            return false;
        }

        var token = authorization.Trim();
        if (token.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
        {
            token = token[7..].Trim();
        }

        var phan = token.Split('.');
        if (phan.Length != 3)
        {
            return false;
        }

        try
        {
            var chuKyThat = HMACSHA256.HashData(Encoding.UTF8.GetBytes(apiSecret), Encoding.ASCII.GetBytes($"{phan[0]}.{phan[1]}"));
            if (!CryptographicOperations.FixedTimeEquals(chuKyThat, GiaiBase64Url(phan[2])))
            {
                return false;
            }

            using var header = JsonDocument.Parse(GiaiBase64Url(phan[0]));
            if (!header.RootElement.TryGetProperty("alg", out var alg) || alg.GetString() != "HS256")
            {
                return false;
            }

            using var payload = JsonDocument.Parse(GiaiBase64Url(phan[1]));
            var goc = payload.RootElement;
            if (!goc.TryGetProperty("iss", out var iss) || iss.GetString() != apiKey)
            {
                return false;
            }

            var giay = new DateTimeOffset(DateTime.SpecifyKind(now, DateTimeKind.Utc)).ToUnixTimeSeconds();
            if ((goc.TryGetProperty("exp", out var exp) && exp.TryGetInt64(out var het) && het < giay)
                || (goc.TryGetProperty("nbf", out var nbf) && nbf.TryGetInt64(out var tu) && tu > giay + 60))
            {
                return false;
            }

            if (!goc.TryGetProperty("sha256", out var bam))
            {
                return false;
            }

            var bamThat = Convert.ToBase64String(SHA256.HashData(than));
            return CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(bamThat), Encoding.ASCII.GetBytes(bam.GetString() ?? string.Empty));
        }
        catch (Exception ex) when (ex is FormatException or JsonException or InvalidOperationException)
        {
            return false;
        }
    }

    /// <summary>Đọc thân webhook; thân không phải JSON hợp lệ thì trả null.</summary>
    public static SuKienLiveKit? Doc(byte[] than)
    {
        try
        {
            using var doc = JsonDocument.Parse(than);
            var goc = doc.RootElement;
            if (goc.ValueKind != JsonValueKind.Object || !goc.TryGetProperty("event", out var loai) || loai.GetString() is not { } tenLoai)
            {
                return null;
            }

            return new SuKienLiveKit(
                tenLoai,
                LayGuid(goc, "room", "name"),
                LayGuid(goc, "participant", "identity"),
                LayLuc(goc));
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private static Guid? LayGuid(JsonElement goc, string doiTuong, string truong) =>
        goc.TryGetProperty(doiTuong, out var d)
        && d.ValueKind == JsonValueKind.Object
        && d.TryGetProperty(truong, out var t)
        && Guid.TryParse(t.GetString(), out var id)
            ? id
            : null;

    /// <summary><c>createdAt</c> là số giây Unix, protobuf JSON có thể viết thành số hoặc chuỗi.</summary>
    private static DateTime? LayLuc(JsonElement goc)
    {
        if (!goc.TryGetProperty("createdAt", out var v))
        {
            return null;
        }

        long giay;
        if (v.ValueKind == JsonValueKind.Number && v.TryGetInt64(out var so))
        {
            giay = so;
        }
        else if (v.ValueKind == JsonValueKind.String && long.TryParse(v.GetString(), out var chuoi))
        {
            giay = chuoi;
        }
        else
        {
            return null;
        }

        return giay > 0 ? DateTimeOffset.FromUnixTimeSeconds(giay).UtcDateTime : null;
    }

    private static byte[] GiaiBase64Url(string s)
    {
        var b64 = s.Replace('-', '+').Replace('_', '/');
        b64 = b64.PadRight(b64.Length + (4 - (b64.Length % 4)) % 4, '=');
        return Convert.FromBase64String(b64);
    }
}
