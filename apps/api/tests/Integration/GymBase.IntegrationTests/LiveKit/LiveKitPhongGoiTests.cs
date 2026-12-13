using System.Net;
using System.Text.Json;
using GymBase.BLBiz.BLCuocGoi;
using GymBase.ModuleContracts.CuocGoi;
using GymBase.TestDoubles;
using Xunit.Abstractions;

namespace GymBase.IntegrationTests.LiveKit;

/// <summary>
/// <c>LiveKitPhongGoi</c> và <c>LiveKitToken</c> với LiveKit server thật: token ký đúng và chỉ vào được đúng một phòng, và định dạng
/// Twirp (<c>ListRooms</c>, <c>ListParticipants</c>, <c>RemoveParticipant</c>, <c>DeleteRoom</c>) khớp với server thật.
/// </summary>
[Trait("Category", "LiveKit")]
[Collection("LiveKit")]
public sealed class LiveKitPhongGoiTests(LiveKitFixture f, ITestOutputHelper output) : LiveKitCuocGoiTestBase(f, output)
{
    [LiveKitFact]
    public async Task Token_vao_phong_ky_dung_chi_co_quyen_vao_dung_mot_phong_va_LiveKit_cho_vao()
    {
        var phong = Guid.NewGuid();
        var tk = Guid.NewGuid();
        var vao = await F.PhongGoi.TaoThongTinVaoAsync(phong, tk, TimeSpan.FromSeconds(300));

        var claims = GiaiMaToken(vao.Token);
        Assert.Equal(LiveKitThat.Key, claims.GetProperty("iss").GetString());
        Assert.Equal(tk.ToString(), claims.GetProperty("sub").GetString());
        Assert.Equal(300, claims.GetProperty("exp").GetInt64() - claims.GetProperty("nbf").GetInt64());
        var video = claims.GetProperty("video");
        Assert.Equal(phong.ToString(), video.GetProperty("room").GetString());
        Assert.True(video.GetProperty("roomJoin").GetBoolean());
        Assert.False(video.TryGetProperty("roomAdmin", out _) || video.TryGetProperty("roomCreate", out _) || video.TryGetProperty("roomList", out _));

        using var khach = KhachLiveKit.Vao(vao.Url, vao.Token);
        Assert.True(await khach.ChoDongAsync("JOINED"), string.Join("|", khach.Dong));
        Assert.Contains(khach.Dong, d => d == $"JOINED {phong} {tk}");

        // Token vào phòng không dùng được để điều khiển server: không liệt kê, không xóa phòng, không đuổi người.
        foreach (var (ham, than) in new (string, object)[]
                 {
                     ("ListRooms", new { }),
                     ("ListParticipants", new { room = phong.ToString() }),
                     ("RemoveParticipant", new { room = phong.ToString(), identity = tk.ToString() }),
                     ("DeleteRoom", new { room = phong.ToString() }),
                 })
        {
            using var res = await TwirpAsync(vao.Token, ham, than);
            Assert.True(res.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden, $"{ham}: {(int)res.StatusCode}");
        }

        Assert.Single(await F.PhongGoi.LayNguoiTrongPhongAsync(phong));
        await F.PhongGoi.DongPhongAsync(phong);
    }

    [LiveKitFact]
    public async Task Token_sai_khoa_hoac_het_han_bi_LiveKit_tu_choi()
    {
        var phong = Guid.NewGuid();
        var tk = Guid.NewGuid();

        var saiKhoa = await PhongGoiRieng(TimeProvider.System, "bi-mat-sai-bi-mat-sai-bi-mat-sai-bi-mat-sai")
            .TaoThongTinVaoAsync(phong, tk, TimeSpan.FromSeconds(300));
        using (var khach = KhachLiveKit.Vao(Url, saiKhoa.Token))
        {
            Assert.True(await khach.ChoDongAsync("ERROR"), string.Join("|", khach.Dong));
            Assert.DoesNotContain(khach.Dong, d => d.StartsWith("JOINED"));
        }

        var dongHo = new DongHoThu { CoDinh = DateTimeOffset.UtcNow.AddMinutes(-10) };
        var hetHan = await PhongGoiRieng(dongHo).TaoThongTinVaoAsync(phong, tk, TimeSpan.FromMinutes(5));
        using (var khach = KhachLiveKit.Vao(Url, hetHan.Token))
        {
            Assert.True(await khach.ChoDongAsync("ERROR"), string.Join("|", khach.Dong));
            Assert.DoesNotContain(khach.Dong, d => d.StartsWith("JOINED"));
        }

        Assert.Empty(await F.PhongGoi.LayNguoiTrongPhongAsync(phong));
    }

    [LiveKitFact]
    public async Task Token_quan_tri_mot_phong_khong_dung_duoc_cho_phong_khac()
    {
        var a = Guid.NewGuid();
        var b = Guid.NewGuid();
        var tokenA = LiveKitToken.TaoQuanTriPhong(LiveKitThat.Key!, LiveKitThat.Secret!, a, DateTime.UtcNow);

        var vaoB = await F.PhongGoi.TaoThongTinVaoAsync(b, Guid.NewGuid(), TimeSpan.FromMinutes(5));
        using var khachB = KhachLiveKit.Vao(vaoB.Url, vaoB.Token);
        Assert.True(await khachB.ChoDongAsync("JOINED"));

        using var xem = await TwirpAsync(tokenA, "ListParticipants", new { room = b.ToString() });
        Assert.True(xem.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden, ((int)xem.StatusCode).ToString());
        using var xoa = await TwirpAsync(tokenA, "DeleteRoom", new { room = b.ToString() });
        Assert.True(xoa.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden, ((int)xoa.StatusCode).ToString());
        Assert.Single(await F.PhongGoi.LayNguoiTrongPhongAsync(b)); // phòng B còn nguyên
        await F.PhongGoi.DongPhongAsync(b);
    }

    [LiveKitFact]
    public async Task Twirp_ListRooms_ListParticipants_RemoveParticipant_DeleteRoom_khop_server_that()
    {
        var phong = Guid.NewGuid();
        var nguoi = Guid.NewGuid();
        var vao = await F.PhongGoi.TaoThongTinVaoAsync(phong, nguoi, TimeSpan.FromMinutes(5));
        using var khach = KhachLiveKit.Vao(vao.Url, vao.Token);
        Assert.True(await khach.ChoDongAsync("JOINED"));

        // Phòng không phải Guid (của hệ thống khác) không làm hỏng việc đọc danh sách.
        var la = "phong-khong-phai-guid-" + Guid.NewGuid().ToString("N");
        using (var tao = await TwirpAsync(TokenQuanTri(), "CreateRoom", new { name = la }))
        {
            Assert.Equal(HttpStatusCode.OK, tao.StatusCode);
        }

        var phongs = await F.PhongGoi.LayDanhSachPhongAsync();
        Assert.Contains(phong, phongs);
        using (var tho = await TwirpAsync(TokenQuanTri(), "ListRooms", new { }))
        {
            Assert.Contains(la, await tho.Content.ReadAsStringAsync()); // server có trả phòng lạ, code bỏ qua
        }

        Assert.Equal([nguoi], await F.PhongGoi.LayNguoiTrongPhongAsync(phong));

        // Phòng chưa từng có: ListParticipants, RemoveParticipant, DeleteRoom đều không ném lỗi.
        var khongCo = Guid.NewGuid();
        Assert.Empty(await F.PhongGoi.LayNguoiTrongPhongAsync(khongCo));
        await F.PhongGoi.DuoiKhoiPhongAsync(khongCo, nguoi);
        await F.PhongGoi.DongPhongAsync(khongCo);
        // Người không có trong phòng đang tồn tại.
        await F.PhongGoi.DuoiKhoiPhongAsync(phong, Guid.NewGuid());
        Assert.Equal([nguoi], await F.PhongGoi.LayNguoiTrongPhongAsync(phong));

        // Đuổi người: client bị ngắt, danh sách rỗng.
        await F.PhongGoi.DuoiKhoiPhongAsync(phong, nguoi);
        Assert.True(await khach.ChoDongAsync("DISCONNECTED"), string.Join("|", khach.Dong));
        Output.WriteLine("Đuổi: " + string.Join("|", khach.Dong));
        Assert.True(await LiveKitFixture.ChoAsync(async () => (await F.PhongGoi.LayNguoiTrongPhongAsync(phong)).Count == 0, 10));

        // Đóng phòng: người trong phòng bị đẩy ra, phòng biến mất khỏi danh sách.
        var phong2 = Guid.NewGuid();
        var vao2 = await F.PhongGoi.TaoThongTinVaoAsync(phong2, nguoi, TimeSpan.FromMinutes(5));
        using var khach2 = KhachLiveKit.Vao(vao2.Url, vao2.Token);
        Assert.True(await khach2.ChoDongAsync("JOINED"));
        Assert.Contains(phong2, await F.PhongGoi.LayDanhSachPhongAsync());
        await F.PhongGoi.DongPhongAsync(phong2);
        Assert.True(await khach2.ChoDongAsync("DISCONNECTED"), string.Join("|", khach2.Dong));
        Assert.DoesNotContain(phong2, await F.PhongGoi.LayDanhSachPhongAsync());

        await F.PhongGoi.DongPhongAsync(phong);
        using var xoaLa = await TwirpAsync(TokenQuanTri(), "DeleteRoom", new { room = la });
    }

    [LiveKitFact]
    public async Task Twirp_sai_khoa_quan_tri_bi_tu_choi_va_ung_dung_nem_loi()
    {
        var phongGoi = PhongGoiRieng(TimeProvider.System, "bi-mat-sai-bi-mat-sai-bi-mat-sai-bi-mat-sai");
        await Assert.ThrowsAsync<HttpRequestException>(() => phongGoi.LayDanhSachPhongAsync());
        await Assert.ThrowsAsync<HttpRequestException>(() => phongGoi.LayNguoiTrongPhongAsync(Guid.NewGuid()));
    }

    private static string Url => LiveKitThat.Url!;
}
