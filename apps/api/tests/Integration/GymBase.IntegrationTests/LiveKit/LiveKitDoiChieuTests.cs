using System.Net;
using System.Net.Http.Json;
using GymBase.BLBiz.BLCuocGoi;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.CuocGoi;
using Microsoft.Extensions.DependencyInjection;
using Xunit.Abstractions;

namespace GymBase.IntegrationTests.LiveKit;

/// <summary>Đối chiếu cuộc gọi trong MySQL với danh sách phòng của LiveKit thật, và LiveKit chết.</summary>
[Trait("Category", "LiveKit")]
[Collection("LiveKit")]
public sealed class LiveKitDoiChieuTests(LiveKitFixture f, ITestOutputHelper output) : LiveKitCuocGoiTestBase(f, output)
{
    [LiveKitFact]
    public async Task Cuoc_dang_noi_con_phong_thi_giu_khong_phong_sau_thoi_gian_cho_thi_dong()
    {
        // Cuộc 1: có người trong phòng thật. Cuộc 2: nghe rồi nhưng chưa ai vào phòng LiveKit (như app chưa nối được).
        var c1 = await HaiBanAsync();
        var (id1, url, token1) = await BatDauAsync(c1.CA, c1.HoiThoai);
        await NgheAsync(c1.CB, id1);
        using var khach = KhachLiveKit.Vao(url, token1);
        Assert.True(await khach.ChoDongAsync("JOINED"));

        var c2 = await HaiBanAsync();
        var (id2, _, _) = await BatDauAsync(c2.CA, c2.HoiThoai);
        await NgheAsync(c2.CB, id2);

        await DoiChieuPhongAsync(); // chưa hết ChoPhongXuatHienGiay: chưa coi là lệch
        Assert.Equal(TrangThaiCuocGoi.dang_goi, (await CuocGoiAsync(id2)).trang_thai);

        await Task.Delay(TimeSpan.FromSeconds(LiveKitFixture.ChoPhongGiay + 1));
        Assert.True(await DoiChieuPhongAsync() >= 1); // cuộc 2 (không có phòng) bị đóng; cuộc 1 (có người) còn nguyên
        var cg2 = await CuocGoiAsync(id2);
        Assert.Equal((TrangThaiCuocGoi.ket_thuc, KetQuaCuocGoi.hoan_thanh), (cg2.trang_thai, cg2.ket_qua));
        Assert.Equal(TrangThaiCuocGoi.dang_goi, (await CuocGoiAsync(id1)).trang_thai);
        await F.PhongGoi.DongPhongAsync(id1);
    }

    [LiveKitFact]
    public async Task Phong_cua_cuoc_goi_da_ket_thuc_bi_dong_con_phong_khong_phai_cua_cuoc_nao_thi_bo_qua()
    {
        var (_, _, hoiThoai, ca, cb) = await HaiBanAsync();
        var (id, _, _) = await BatDauAsync(ca, hoiThoai);
        var tu = await cb.PostAsync($"{CuocGoiUrl}/{id}/tu-choi", null);
        Assert.Equal(HttpStatusCode.OK, tu.StatusCode);
        Assert.Equal(TrangThaiCuocGoi.ket_thuc, (await CuocGoiAsync(id)).trang_thai);

        // Phòng của cuộc đã kết thúc vẫn còn ở LiveKit (ví dụ lệnh đóng phòng đã rớt): có người ở trong.
        var vao = await F.PhongGoi.TaoThongTinVaoAsync(id, Guid.NewGuid(), TimeSpan.FromMinutes(5));
        using var khach = KhachLiveKit.Vao(vao.Url, vao.Token);
        Assert.True(await khach.ChoDongAsync("JOINED"));
        // Phòng lạ (không phải Guid) và phòng Guid không thuộc cuộc gọi nào.
        var la = "phong-la-" + Guid.NewGuid().ToString("N");
        var khongThuoc = Guid.NewGuid();
        using (var tao = await TwirpAsync(TokenQuanTri(), "CreateRoom", new { name = la }))
        {
            Assert.Equal(HttpStatusCode.OK, tao.StatusCode);
        }

        using (var tao = await TwirpAsync(TokenQuanTri(), "CreateRoom", new { name = khongThuoc.ToString() }))
        {
            Assert.Equal(HttpStatusCode.OK, tao.StatusCode);
        }

        await DoiChieuPhongAsync();

        Assert.True(await khach.ChoDongAsync("DISCONNECTED"), string.Join("|", khach.Dong));
        var con = await F.PhongGoi.LayDanhSachPhongAsync();
        Assert.DoesNotContain(id, con);
        Assert.Contains(khongThuoc, con);
        using (var ds = await TwirpAsync(TokenQuanTri(), "ListRooms", new { }))
        {
            Assert.Contains(la, await ds.Content.ReadAsStringAsync());
        }

        await F.PhongGoi.DongPhongAsync(khongThuoc);
        using var xoa = await TwirpAsync(TokenQuanTri(), "DeleteRoom", new { room = la });
    }

    [LiveKitFact]
    public async Task Nguoi_goi_vao_phong_roi_rot_khi_dang_do_chuong_thi_phong_dong_va_cuoc_goi_bi_huy()
    {
        var (_, _, hoiThoai, ca, _) = await HaiBanAsync();
        var (id, url, token) = await BatDauAsync(ca, hoiThoai);
        using var khach = KhachLiveKit.Vao(url, token);
        Assert.True(await khach.ChoDongAsync("JOINED"));
        await khach.RoiAsync();

        Assert.True(await LiveKitFixture.ChoAsync(() => Task.FromResult(F.CoWebhook("room_finished", id)), 60));
        Assert.True(await LiveKitFixture.ChoAsync(async () => (await CuocGoiAsync(id)).trang_thai == TrangThaiCuocGoi.ket_thuc, 10));
        Assert.Equal(KetQuaCuocGoi.huy, (await CuocGoiAsync(id)).ket_qua); // chưa ai nói: hoan_thanh đổi thành huy
    }

    [LiveKitDungFact]
    public async Task LiveKit_chet_thi_sau_3_lan_doi_chieu_cuoc_dang_noi_dong_voi_loi_va_LiveKit_song_lai_thi_het_dem_loi()
    {
        var (_, _, hoiThoai, ca, cb) = await HaiBanAsync();
        var (id, _, _) = await BatDauAsync(ca, hoiThoai);
        await NgheAsync(cb, id);
        var tinhTrang = F.App.Services.GetRequiredService<TinhTrangLiveKit>();
        var container = LiveKitThat.Container!;
        try
        {
            await LiveKitFixture.LenhDockerAsync("stop", "-t", "1", container);
            await DoiChieuPhongAsync();
            Assert.Equal(1, tinhTrang.SoLanLoiLienTiep);
            await DoiChieuPhongAsync();
            Assert.Equal(2, tinhTrang.SoLanLoiLienTiep);
            Assert.Equal(TrangThaiCuocGoi.dang_goi, (await CuocGoiAsync(id)).trang_thai); // mới 2 lần: chưa đóng
            // Hỏi người trong phòng khi LiveKit chết: không đoán, không kết thúc cuộc.
            await XuLyMatKetNoiAsync();
            Assert.Equal(TrangThaiCuocGoi.dang_goi, (await CuocGoiAsync(id)).trang_thai);
            Assert.True(await DoiChieuPhongAsync() >= 1);
            var cg = await CuocGoiAsync(id);
            Assert.Equal((TrangThaiCuocGoi.ket_thuc, KetQuaCuocGoi.loi), (cg.trang_thai, cg.ket_qua));
        }
        finally
        {
            await LiveKitFixture.LenhDockerAsync("start", container);
        }

        // Sau khi LiveKit sống lại, một lượt đối chiếu thành công đặt lại bộ đếm.
        Assert.True(await LiveKitFixture.ChoAsync(
            async () =>
            {
                try
                {
                    await F.PhongGoi.LayDanhSachPhongAsync();
                    return true;
                }
                catch (HttpRequestException)
                {
                    return false;
                }
            },
            30));
        await DoiChieuPhongAsync();
        Assert.Equal(0, tinhTrang.SoLanLoiLienTiep);
    }
}
