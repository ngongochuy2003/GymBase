using GymBase.BLBiz.BLLoTrinh;

namespace GymBase.UnitTests.Biz;

/// <summary>Lịch của job tự hoàn thành lộ trình: 00:05 giờ Việt Nam mỗi đêm.</summary>
public sealed class DongLoTrinhServiceTests
{
    [Theory]
    [InlineData("2026-12-02T00:04:00+07:00", 1)]
    [InlineData("2026-12-02T00:05:00+07:00", 24 * 60)]
    [InlineData("2026-12-02T23:00:00+07:00", 65)]
    // Đồng hồ server chạy UTC: 17:00 UTC là nửa đêm ở Việt Nam.
    [InlineData("2026-12-02T17:00:00+00:00", 5)]
    public void Luot_sau_la_0005_gio_viet_nam_ke_tiep(string bayGio, int soPhut) =>
        Assert.Equal(
            TimeSpan.FromMinutes(soPhut),
            DongLoTrinhService.BLChoDenLuotSau(DateTimeOffset.Parse(bayGio, System.Globalization.CultureInfo.InvariantCulture)));
}
