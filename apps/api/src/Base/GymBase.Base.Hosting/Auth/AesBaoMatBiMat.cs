using System.Security.Cryptography;
using System.Text;
using GymBase.Base.Auth;
using Microsoft.Extensions.Configuration;

namespace GymBase.Base.Hosting.Auth;

/// <summary>
/// AES-256-GCM, mỗi lần mã hóa một nonce mới. Khóa lấy từ <c>BaoMat:KhoaMaHoa</c> (Base64 của 32 byte); bỏ trống thì suy ra từ
/// <c>Jwt:SigningKey</c> bằng HKDF, khi đó đổi khóa ký JWT làm mọi bí mật đã lưu không giải mã được nữa.
/// </summary>
public sealed class AesBaoMatBiMat : IBaoMatBiMat
{
    public const string ConfigKey = "BaoMat:KhoaMaHoa";

    private const int KeyBytes = 32;
    private const int NonceBytes = 12;
    private const int TagBytes = 16;

    private readonly byte[] _key;

    public AesBaoMatBiMat(IConfiguration configuration, JwtSettings jwt)
    {
        _key = configuration[ConfigKey] is { Length: > 0 } configured
            ? ReadKey(configured)
            : HKDF.DeriveKey(HashAlgorithmName.SHA256, jwt.SigningKey, KeyBytes, info: "gymbase-bi-mat-v1"u8.ToArray());
    }

    public string MaHoa(string giaTri)
    {
        var plain = Encoding.UTF8.GetBytes(giaTri);
        var result = new byte[NonceBytes + TagBytes + plain.Length];
        var nonce = result.AsSpan(0, NonceBytes);
        RandomNumberGenerator.Fill(nonce);
        using var aes = new AesGcm(_key, TagBytes);
        aes.Encrypt(nonce, plain, result.AsSpan(NonceBytes + TagBytes), result.AsSpan(NonceBytes, TagBytes));
        return Convert.ToBase64String(result);
    }

    public string? GiaiMa(string daMaHoa)
    {
        var bytes = new byte[daMaHoa.Length];
        if (!Convert.TryFromBase64String(daMaHoa, bytes, out var length) || length < NonceBytes + TagBytes)
        {
            return null;
        }

        var plain = new byte[length - NonceBytes - TagBytes];
        try
        {
            using var aes = new AesGcm(_key, TagBytes);
            aes.Decrypt(
                bytes.AsSpan(0, NonceBytes),
                bytes.AsSpan(NonceBytes + TagBytes, plain.Length),
                bytes.AsSpan(NonceBytes, TagBytes),
                plain);
        }
        catch (AuthenticationTagMismatchException)
        {
            return null;
        }

        return Encoding.UTF8.GetString(plain);
    }

    private static byte[] ReadKey(string configured)
    {
        var bytes = new byte[configured.Length];
        return Convert.TryFromBase64String(configured, bytes, out var length) && length == KeyBytes
            ? bytes[..length]
            : throw new InvalidOperationException($"{ConfigKey} phải là chuỗi Base64 của đúng {KeyBytes} byte ngẫu nhiên.");
    }
}
