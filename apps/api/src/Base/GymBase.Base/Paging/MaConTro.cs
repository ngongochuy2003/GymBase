using System.Buffers.Text;
using System.Text.Json;
using GymBase.Base.Exceptions;

namespace GymBase.Base.Paging;

/// <summary>Mã hóa vị trí xếp của mục cuối thành con trỏ (JSON, base64url) cho <see cref="CursorResult{T}"/>.</summary>
public static class MaConTro
{
    public static string Ma<T>(T conTro) => Base64Url.EncodeToString(JsonSerializer.SerializeToUtf8Bytes(conTro));

    /// <summary>Null khi không gửi con trỏ.</summary>
    /// <exception cref="ValidationFailedException">Con trỏ không đọc được.</exception>
    public static T? Giai<T>(string? cursor) where T : class
    {
        if (string.IsNullOrEmpty(cursor))
        {
            return null;
        }

        try
        {
            return JsonSerializer.Deserialize<T>(Base64Url.DecodeFromChars(cursor));
        }
        catch (Exception ex) when (ex is JsonException or FormatException)
        {
            throw new ValidationFailedException(new Dictionary<string, string[]> { ["cursor"] = ["Con trỏ không hợp lệ."] });
        }
    }
}
