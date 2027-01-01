using System.Text.Json;

namespace GymBase.BLBiz.BLHoSo;

/// <summary>
/// Đọc <c>ho_so_nguoi_dung.lien_ket</c>: app lưu chuỗi JSON <c>{ instagram, tiktok, website }</c>, bản cũ lưu thẳng URL website.
/// </summary>
internal static class LienKetHoSo
{
    public const string Website = "website";
    public const int DaiToiDa = 2000;
    private const int MangXaHoiToiDa = 200;

    /// <summary>Các liên kết có chữ, theo tên (<c>website</c>, <c>instagram</c>...). Trả false khi chuỗi JSON hỏng.</summary>
    public static bool Doc(string? lienKet, out IReadOnlyDictionary<string, string> cacLienKet)
    {
        var ketQua = new Dictionary<string, string>();
        cacLienKet = ketQua;
        var gon = lienKet?.Trim();
        if (string.IsNullOrEmpty(gon))
        {
            return true;
        }

        if (!gon.StartsWith('{'))
        {
            ketQua[Website] = gon;
            return true;
        }

        try
        {
            using var json = JsonDocument.Parse(gon);
            foreach (var muc in json.RootElement.EnumerateObject().Where(m => m.Value.ValueKind != JsonValueKind.Null))
            {
                if (muc.Value.ValueKind != JsonValueKind.String)
                {
                    return false;
                }

                if (muc.Value.GetString()!.Trim() is { Length: > 0 } chuoi)
                {
                    ketQua[muc.Name] = chuoi;
                }
            }

            return true;
        }
        // InvalidOperationException: chuỗi có mã Unicode không ghép được thành chữ.
        catch (Exception ex) when (ex is JsonException or InvalidOperationException)
        {
            return false;
        }
    }

    /// <summary>Tên tài khoản hoặc địa chỉ http/https; địa chỉ kiểu khác (<c>javascript:</c>...) không nhận.</summary>
    public static bool MangXaHoiHopLe(string lienKet) =>
        lienKet.Length <= MangXaHoiToiDa
        && (!Uri.TryCreate(lienKet, UriKind.Absolute, out var uri) || uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);

    /// <summary>Địa chỉ web http/https có tên miền. Nhận cả tên miền trần (<c>gymbase.vn</c>) vì app bản cũ gửi đúng chữ người dùng gõ.</summary>
    public static bool WebsiteHopLe(string website)
    {
        var url = website.Contains("://", StringComparison.Ordinal) ? website : $"https://{website}";
        return !website.Any(char.IsWhiteSpace)
            && Uri.TryCreate(url, UriKind.Absolute, out var uri)
            && (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps)
            && uri.HostNameType == UriHostNameType.Dns
            && uri.Host.Trim('.').Contains('.');
    }
}
