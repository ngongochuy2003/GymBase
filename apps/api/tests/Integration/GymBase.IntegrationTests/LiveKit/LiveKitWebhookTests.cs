using System.Net;
using System.Text;
using GymBase.BLBiz.BLCuocGoi;
using GymBase.Entities.Biz.Enums;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Xunit.Abstractions;

namespace GymBase.IntegrationTests.LiveKit;

/// <summary>
/// Webhook THẬT của LiveKit gọi <c>POST /webhooks/livekit</c> (qua một Kestrel nhận rồi chuyển nguyên byte và header vào app), và các
/// nhánh mất kết nối, nối lại, phòng đóng của cuộc gọi 1-1 với người vào phòng thật (client node thay điện thoại).
/// </summary>
[Trait("Category", "LiveKit")]
[Collection("LiveKit")]
public sealed class LiveKitWebhookTests(LiveKitFixture f, ITestOutputHelper output) : LiveKitCuocGoiTestBase(f, output)
{
    /// <summary>Hai bên gọi và nghe qua HTTP rồi cùng vào phòng LiveKit bằng đúng token API cấp.</summary>
    private async Task<(Guid A, Guid B, Guid Id, KhachLiveKit KA, KhachLiveKit KB, string TokenA)> DangNoiAsync()
    {
        var (a, b, hoiThoai, ca, cb) = await HaiBanAsync();
        var (id, url, tokenA) = await BatDauAsync(ca, hoiThoai);
        var (_, _, tokenB) = await NgheAsync(cb, id);
        var ka = KhachLiveKit.Vao(url, tokenA);
        var kb = KhachLiveKit.Vao(url, tokenB);
        Assert.True(await ka.ChoDongAsync("JOINED"), string.Join("|", ka.Dong));
        Assert.True(await kb.ChoDongAsync("JOINED"), string.Join("|", kb.Dong));
        return (a, b, id, ka, kb, tokenA);
    }

    [LiveKitFact]
    public async Task Webhook_that_dung_chu_ky_va_dinh_dang_participant_joined_va_room_started_deu_duoc_API_chap_nhan()
    {
        var (a, b, id, ka, kb, _) = await DangNoiAsync();
        using var _ka = ka;
        using var _kb = kb;

        Assert.True(await LiveKitFixture.ChoAsync(() => Task.FromResult(F.CoWebhook("participant_joined", id, a) && F.CoWebhook("participant_joined", id, b)), 15));
        var nhan = F.Webhooks.Where(w => w.PhongId == id).ToList();
        Assert.All(nhan, w => Assert.Equal(200, w.MaTraLai));
        Assert.Contains(nhan, w => w.Loai == "room_started"); // sự kiện không liên quan vẫn được trả 200
        var vao = nhan.First(w => w.Loai == "participant_joined" && w.TaiKhoanId == a);
        Output.WriteLine("Authorization: " + vao.Authorization[..40] + "...");
        Output.WriteLine("Thân: " + vao.Than);

        // Chữ ký thật nhưng thân bị sửa, hoặc header sai: 401.
        using var http = F.App.GetTestClient();
        using var suaThan = new HttpRequestMessage(HttpMethod.Post, "/webhooks/livekit") { Content = new StringContent(vao.Than.Replace("participant_joined", "room_finished")) };
        suaThan.Headers.TryAddWithoutValidation("Authorization", vao.Authorization);
        Assert.Equal(HttpStatusCode.Unauthorized, (await http.SendAsync(suaThan)).StatusCode);
        using var khongHeader = new HttpRequestMessage(HttpMethod.Post, "/webhooks/livekit") { Content = new StringContent(vao.Than) };
        Assert.Equal(HttpStatusCode.Unauthorized, (await http.SendAsync(khongHeader)).StatusCode);
        // Chữ ký thật, thân giữ nguyên: gửi lại vẫn được (webhook trùng không hại).
        using var lai = new HttpRequestMessage(HttpMethod.Post, "/webhooks/livekit") { Content = new StringContent(vao.Than, Encoding.UTF8, "application/webhook+json") };
        lai.Headers.TryAddWithoutValidation("Authorization", vao.Authorization);
        Assert.Equal(HttpStatusCode.OK, (await http.SendAsync(lai)).StatusCode);

        Assert.Equal(TrangThaiCuocGoi.dang_goi, (await CuocGoiAsync(id)).trang_thai);
        await F.PhongGoi.DongPhongAsync(id);
    }

    [LiveKitFact]
    public async Task Roi_phong_dang_hoang_ghi_moc_roi_het_han_thi_cuoc_goi_ket_thuc_va_phong_dong()
    {
        var (a, b, id, ka, kb, _) = await DangNoiAsync();
        using var _ka = ka;
        using var _kb = kb;

        await ka.RoiAsync();
        Assert.True(await LiveKitFixture.ChoAsync(() => Task.FromResult(F.CoWebhook("participant_left", id, a)), 15));
        var left = F.Webhooks.First(w => w.Loai == "participant_left" && w.TaiKhoanId == a);
        Output.WriteLine("participant_left: " + left.Than);
        Assert.Equal(200, left.MaTraLai);
        Assert.True(await LiveKitFixture.ChoAsync(async () => (await ThanhVienAsync(id, a)).mat_ket_noi_luc is not null, 10));
        Assert.Null((await ThanhVienAsync(id, b)).mat_ket_noi_luc);

        // Chưa quá hạn thì chưa kết thúc.
        await XuLyMatKetNoiAsync();
        Assert.Equal(TrangThaiCuocGoi.dang_goi, (await CuocGoiAsync(id)).trang_thai);

        await Task.Delay(TimeSpan.FromSeconds(LiveKitFixture.MatKetNoiGiay + 1));
        Assert.True(await XuLyMatKetNoiAsync() >= 1);
        var cg = await CuocGoiAsync(id);
        Assert.Equal((TrangThaiCuocGoi.ket_thuc, KetQuaCuocGoi.hoan_thanh), (cg.trang_thai, cg.ket_qua));

        // Phòng bị đóng: B bị đẩy ra, LiveKit gửi room_finished về API (cuộc đã kết thúc nên bị bỏ qua, vẫn 200).
        Assert.True(await kb.ChoDongAsync("DISCONNECTED"), string.Join("|", kb.Dong));
        Assert.True(await LiveKitFixture.ChoAsync(() => Task.FromResult(F.CoWebhook("room_finished", id)), 15));
        Assert.All(F.Webhooks.Where(w => w.PhongId == id), w => Assert.Equal(200, w.MaTraLai));
        Assert.DoesNotContain(id, await F.PhongGoi.LayDanhSachPhongAsync());
    }

    [LiveKitFact]
    public async Task Noi_lai_bang_token_cu_truoc_han_xoa_moc_va_cuoc_goi_tiep_tuc()
    {
        var (a, _, id, ka, kb, tokenA) = await DangNoiAsync();
        using var _ka = ka;
        using var _kb = kb;
        await ka.RoiAsync();
        Assert.True(await LiveKitFixture.ChoAsync(async () => (await ThanhVienAsync(id, a)).mat_ket_noi_luc is not null, 15));

        // Token vẫn còn hạn (300 giây): LiveKit cho vào lại bằng đúng token đã cấp. Ghi nhận hành vi thật.
        var url = LiveKitThat.Url!;
        using var lai = KhachLiveKit.Vao(url, tokenA);
        Assert.True(await lai.ChoDongAsync("JOINED"), string.Join("|", lai.Dong));
        Assert.True(await LiveKitFixture.ChoAsync(async () => (await ThanhVienAsync(id, a)).mat_ket_noi_luc is null, 15));

        await Task.Delay(TimeSpan.FromSeconds(LiveKitFixture.MatKetNoiGiay + 1));
        await XuLyMatKetNoiAsync();
        Assert.Equal(TrangThaiCuocGoi.dang_goi, (await CuocGoiAsync(id)).trang_thai);
        await F.PhongGoi.DongPhongAsync(id);
    }

    [LiveKitFact]
    public async Task Mat_mang_dot_ngot_LiveKit_bao_participant_left_sau_bao_lau_roi_cuoc_goi_ket_thuc()
    {
        var (a, _, id, ka, kb, _) = await DangNoiAsync();
        using var _ka = ka;
        using var _kb = kb;

        var luc = DateTime.UtcNow;
        ka.Dut(); // không rời đàng hoàng, như tắt nguồn hay mất mạng
        Assert.True(await LiveKitFixture.ChoAsync(() => Task.FromResult(F.CoWebhook("participant_left", id, a)), 90), "LiveKit không báo participant_left trong 90 giây.");
        Output.WriteLine($"LiveKit báo participant_left sau {(DateTime.UtcNow - luc).TotalSeconds:F1} giây kể từ lúc đứt.");
        Output.WriteLine("Thân: " + F.Webhooks.First(w => w.Loai == "participant_left" && w.TaiKhoanId == a).Than);

        Assert.True(await LiveKitFixture.ChoAsync(async () => (await ThanhVienAsync(id, a)).mat_ket_noi_luc is not null, 10));
        await Task.Delay(TimeSpan.FromSeconds(LiveKitFixture.MatKetNoiGiay + 1));
        await XuLyMatKetNoiAsync();
        Assert.Equal(KetQuaCuocGoi.hoan_thanh, (await CuocGoiAsync(id)).ket_qua);
    }

    [LiveKitFact]
    public async Task Hai_ben_cung_roi_het_gio_cho_phong_LiveKit_gui_room_finished_va_cuoc_goi_ket_thuc_khong_can_worker()
    {
        var (_, _, id, ka, kb, _) = await DangNoiAsync();
        using var _ka = ka;
        using var _kb = kb;
        await ka.RoiAsync();
        await kb.RoiAsync();

        var luc = DateTime.UtcNow;
        Assert.True(await LiveKitFixture.ChoAsync(() => Task.FromResult(F.CoWebhook("room_finished", id)), 60), "Không có room_finished.");
        Output.WriteLine($"room_finished sau {(DateTime.UtcNow - luc).TotalSeconds:F1} giây kể từ lúc người cuối rời.");
        Output.WriteLine("Thân: " + F.Webhooks.First(w => w.Loai == "room_finished" && w.PhongId == id).Than);
        Assert.True(await LiveKitFixture.ChoAsync(async () => (await CuocGoiAsync(id)).trang_thai == TrangThaiCuocGoi.ket_thuc, 10));
        Assert.Equal(KetQuaCuocGoi.hoan_thanh, (await CuocGoiAsync(id)).ket_qua);
    }

    [LiveKitFact]
    public async Task Mat_ket_noi_nhung_LiveKit_van_thay_nguoi_do_trong_phong_thi_chi_xoa_moc()
    {
        var (a, _, id, ka, kb, _) = await DangNoiAsync();
        using var _ka = ka;
        using var _kb = kb;

        // Giả lập webhook participant_left đến muộn so với lần nối lại: mốc cũ nhưng người vẫn ở trong phòng.
        using (var scope = F.Scope())
        {
            var repo = scope.ServiceProvider.GetRequiredService<GymBase.DLBiz.Contract.DLCuocGoi.ICuocGoiRepository>();
            await repo.DLSetMatKetNoiAsync(id, a, DateTime.UtcNow.AddSeconds(-60), default);
        }

        Assert.NotNull((await ThanhVienAsync(id, a)).mat_ket_noi_luc);
        await XuLyMatKetNoiAsync();
        Assert.Null((await ThanhVienAsync(id, a)).mat_ket_noi_luc);
        Assert.Equal(TrangThaiCuocGoi.dang_goi, (await CuocGoiAsync(id)).trang_thai);
        await F.PhongGoi.DongPhongAsync(id);
    }
}
