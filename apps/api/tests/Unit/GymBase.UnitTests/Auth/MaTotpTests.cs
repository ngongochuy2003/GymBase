using GymBase.BLAuth.BLXacThuc;

namespace GymBase.UnitTests.Auth;

/// <summary>Kiểm với vector thử của RFC 6238 (SHA-1), lấy 6 chữ số cuối.</summary>
public sealed class MaTotpTests
{
    /// <summary>Base32 của chuỗi "12345678901234567890" trong RFC.</summary>
    private const string KhoaRfc = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

    [Theory]
    [InlineData(59, "287082")]
    [InlineData(1111111109, "081804")]
    [InlineData(1111111111, "050471")]
    [InlineData(1234567890, "005924")]
    [InlineData(2000000000, "279037")]
    public void Ma_khop_vector_cua_rfc(long giay, string ma) =>
        Assert.Equal(ma, MaTotp.TinhMa(KhoaRfc, DateTimeOffset.FromUnixTimeSeconds(giay)));

    [Theory]
    [InlineData(-30, true)]
    [InlineData(0, true)]
    [InlineData(30, true)]
    [InlineData(-90, false)]
    [InlineData(90, false)]
    public void Chap_nhan_lech_gio_mot_buoc(int lechGiay, bool hopLe)
    {
        var now = DateTimeOffset.FromUnixTimeSeconds(1_800_000_015);
        var ma = MaTotp.TinhMa(KhoaRfc, now.AddSeconds(lechGiay));

        Assert.Equal(hopLe, MaTotp.TimBuocKhop(KhoaRfc, ma, now, null) is not null);
    }

    [Fact]
    public void Ma_da_dung_khong_dung_lai_duoc()
    {
        var now = DateTimeOffset.FromUnixTimeSeconds(1_800_000_015);
        var ma = MaTotp.TinhMa(KhoaRfc, now);
        var buoc = MaTotp.TimBuocKhop(KhoaRfc, ma, now, null);

        Assert.NotNull(buoc);
        Assert.Null(MaTotp.TimBuocKhop(KhoaRfc, ma, now, buoc));
    }

    [Fact]
    public void Khoa_moi_dung_duoc_ngay_va_khac_nhau()
    {
        var khoa = MaTotp.TaoKhoa();
        var now = DateTimeOffset.UtcNow;

        Assert.NotEqual(khoa, MaTotp.TaoKhoa());
        Assert.NotNull(MaTotp.TimBuocKhop(khoa, MaTotp.TinhMa(khoa, now), now, null));
        Assert.Contains($"secret={khoa}", MaTotp.TaoUri("GymBase Admin", "a@b.test", khoa));
    }
}
