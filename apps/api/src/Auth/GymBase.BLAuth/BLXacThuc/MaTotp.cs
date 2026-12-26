using System.Buffers.Binary;
using System.Security.Cryptography;
using System.Text;

namespace GymBase.BLAuth.BLXacThuc;

/// <summary>
/// Mã dùng một lần theo thời gian (RFC 6238): HMAC-SHA1, 6 số, mỗi bước 30 giây, đúng mặc định của Google Authenticator và các
/// app tương tự.
/// </summary>
public static class MaTotp
{
    public const int SoChuSo = 6;

    private const int BuocGiay = 30;
    private const int KhoaBytes = 20;

    /// <summary>Chấp nhận lệch một bước mỗi bên để đồng hồ điện thoại chạy sai chút ít vẫn dùng được.</summary>
    private const int LechBuoc = 1;

    private const string BangBase32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

    /// <summary>Khóa mới, dạng Base32 để người dùng gõ tay được khi không quét được mã QR.</summary>
    public static string TaoKhoa() => MaHoaBase32(RandomNumberGenerator.GetBytes(KhoaBytes));

    /// <summary>
    /// Bước thời gian khớp với <paramref name="ma"/>, null nếu mã sai. Bước không lớn hơn <paramref name="buocDaDung"/> bị bỏ qua để
    /// một mã không dùng được hai lần.
    /// </summary>
    public static long? TimBuocKhop(string khoa, string ma, DateTimeOffset bayGio, long? buocDaDung)
    {
        var nhap = Encoding.ASCII.GetBytes(ma);
        var khoaBytes = GiaiMaBase32(khoa);
        var hienTai = bayGio.ToUnixTimeSeconds() / BuocGiay;
        for (var buoc = hienTai - LechBuoc; buoc <= hienTai + LechBuoc; buoc++)
        {
            if (!(buoc <= buocDaDung)
                && CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(TinhMa(khoaBytes, buoc)), nhap))
            {
                return buoc;
            }
        }

        return null;
    }

    /// <summary>Mã tại một thời điểm.</summary>
    public static string TinhMa(string khoa, DateTimeOffset thoiDiem) =>
        TinhMa(GiaiMaBase32(khoa), thoiDiem.ToUnixTimeSeconds() / BuocGiay);

    /// <summary>Địa chỉ <c>otpauth://</c> để vẽ mã QR.</summary>
    public static string TaoUri(string nhaPhatHanh, string tenTaiKhoan, string khoa) =>
        $"otpauth://totp/{Uri.EscapeDataString(nhaPhatHanh)}:{Uri.EscapeDataString(tenTaiKhoan)}"
        + $"?secret={khoa}&issuer={Uri.EscapeDataString(nhaPhatHanh)}&digits={SoChuSo}&period={BuocGiay}";

    private static string TinhMa(byte[] khoa, long buoc)
    {
        Span<byte> dem = stackalloc byte[sizeof(long)];
        BinaryPrimitives.WriteInt64BigEndian(dem, buoc);
        Span<byte> bam = stackalloc byte[HMACSHA1.HashSizeInBytes];
        HMACSHA1.HashData(khoa, dem, bam);

        var viTri = bam[^1] & 0x0F;
        var so = (BinaryPrimitives.ReadInt32BigEndian(bam[viTri..]) & int.MaxValue) % (int)Math.Pow(10, SoChuSo);
        return so.ToString($"D{SoChuSo}");
    }

    private static string MaHoaBase32(byte[] duLieu)
    {
        var ketQua = new StringBuilder((duLieu.Length * 8 + 4) / 5);
        int boNho = 0, soBit = 0;
        foreach (var b in duLieu)
        {
            boNho = (boNho << 8) | b;
            soBit += 8;
            while (soBit >= 5)
            {
                soBit -= 5;
                ketQua.Append(BangBase32[(boNho >> soBit) & 31]);
            }

            boNho &= (1 << soBit) - 1;
        }

        if (soBit > 0)
        {
            ketQua.Append(BangBase32[(boNho << (5 - soBit)) & 31]);
        }

        return ketQua.ToString();
    }

    private static byte[] GiaiMaBase32(string chuoi)
    {
        var ketQua = new List<byte>(chuoi.Length * 5 / 8);
        int boNho = 0, soBit = 0;
        foreach (var kyTu in chuoi)
        {
            boNho = (boNho << 5) | BangBase32.IndexOf(kyTu, StringComparison.Ordinal);
            soBit += 5;
            if (soBit >= 8)
            {
                soBit -= 8;
                ketQua.Add((byte)(boNho >> soBit));
                boNho &= (1 << soBit) - 1;
            }
        }

        return [.. ketQua];
    }
}
