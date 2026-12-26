using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using GymBase.BLBiz.BLCuocGoi;
using Xunit;

namespace GymBase.UnitTests.Biz;

public sealed class LiveKitTokenTests
{
    private static readonly DateTime Gio = new(2026, 12, 10, 8, 0, 0, DateTimeKind.Utc);

    private static byte[] GiaiMa(string s) =>
        Convert.FromBase64String(s.Replace('-', '+').Replace('_', '/').PadRight((s.Length + 3) / 4 * 4, '='));

    [Fact]
    public void TaoVaoPhong_ChiCoQuyenVaoDungMotPhongVaHetHanNgan()
    {
        var phong = Guid.CreateVersion7();
        var nguoi = Guid.CreateVersion7();

        var token = LiveKitToken.TaoVaoPhong("khoa-api", "bi-mat-bi-mat-bi-mat-bi-mat-32", phong, nguoi, Gio, TimeSpan.FromMinutes(5));

        var phan = token.Split('.');
        Assert.Equal(3, phan.Length);
        // Chữ ký tính độc lập bằng một hàm HMAC khác đường ký của lớp, bí mật khác thì khác.
        var mongDoi = HMACSHA256.HashData(Encoding.UTF8.GetBytes("bi-mat-bi-mat-bi-mat-bi-mat-32"), Encoding.ASCII.GetBytes($"{phan[0]}.{phan[1]}"));
        Assert.Equal(mongDoi, GiaiMa(phan[2]));

        using var payload = JsonDocument.Parse(GiaiMa(phan[1]));
        var goc = payload.RootElement;
        Assert.Equal("khoa-api", goc.GetProperty("iss").GetString());
        Assert.Equal(nguoi.ToString(), goc.GetProperty("sub").GetString());
        var nbf = new DateTimeOffset(Gio).ToUnixTimeSeconds();
        Assert.Equal(nbf, goc.GetProperty("nbf").GetInt64());
        Assert.Equal(nbf + 300, goc.GetProperty("exp").GetInt64());
        var video = goc.GetProperty("video");
        Assert.Equal(phong.ToString(), video.GetProperty("room").GetString());
        Assert.True(video.GetProperty("roomJoin").GetBoolean());
        Assert.False(video.TryGetProperty("roomCreate", out _));
        Assert.False(video.TryGetProperty("roomAdmin", out _));
    }

    [Fact]
    public void TaoQuanTri_KhongGanVoiPhongNaoVaHetHanSauMotPhut()
    {
        var token = LiveKitToken.TaoQuanTri("khoa-api", "bi-mat-bi-mat-bi-mat-bi-mat-32", Gio);

        using var payload = JsonDocument.Parse(GiaiMa(token.Split('.')[1]));
        Assert.Equal(60, payload.RootElement.GetProperty("exp").GetInt64() - payload.RootElement.GetProperty("nbf").GetInt64());
        Assert.True(payload.RootElement.GetProperty("video").GetProperty("roomCreate").GetBoolean());
        Assert.False(payload.RootElement.GetProperty("video").TryGetProperty("room", out _));
    }
}
