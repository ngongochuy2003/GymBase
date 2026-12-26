using System.Net;
using System.Net.Http.Json;
using GymBase.Entities.Biz.Enums;
using GymBase.IntegrationTests.MySql;
using GymBase.ModuleContracts.CuocGoi;
using Microsoft.Extensions.DependencyInjection;
using Xunit.Abstractions;

namespace GymBase.IntegrationTests.LiveKit;

/// <summary>Gọi nhóm và việc đuổi người (bị chặn, bị loại khỏi nhóm) với người vào phòng LiveKit thật.</summary>
[Trait("Category", "LiveKit")]
[Collection("LiveKit")]
public sealed class LiveKitCuocGoiNhomTests(LiveKitFixture f, ITestOutputHelper output) : LiveKitCuocGoiTestBase(f, output)
{
    [LiveKitFact]
    public async Task Goi_nhom_toi_da_NguoiToiDa_nguoi_API_tu_choi_nguoi_thu_4_nhung_LiveKit_tu_no_khong_chan()
    {
        var pt = await MySqlDuLieuMau.TaiKhoanAsync("PT");
        var x = await MySqlDuLieuMau.TaiKhoanAsync("X");
        var y = await MySqlDuLieuMau.TaiKhoanAsync("Y");
        var z = await MySqlDuLieuMau.TaiKhoanAsync("Z");
        var nhom = await MySqlDuLieuMau.NhomChatAsync(pt, x, y, z);
        var (cPt, cX, cY, cZ) = (await F.ClientAsync(pt), await F.ClientAsync(x), await F.ClientAsync(y), await F.ClientAsync(z));

        var (id, url, tokenPt) = await BatDauAsync(cPt, nhom);
        var (_, _, tokenX) = await NgheAsync(cX, id);
        var (_, _, tokenY) = await NgheAsync(cY, id);
        using var kPt = KhachLiveKit.Vao(url, tokenPt);
        using var kX = KhachLiveKit.Vao(url, tokenX);
        using var kY = KhachLiveKit.Vao(url, tokenY);
        Assert.True(await kPt.ChoDongAsync("JOINED") && await kX.ChoDongAsync("JOINED") && await kY.ChoDongAsync("JOINED"));
        Assert.Equal(LiveKitFixture.NguoiToiDaThoaiNhom, (await F.PhongGoi.LayNguoiTrongPhongAsync(id)).Count);

        // Người thứ 4: API từ chối và không cấp token.
        var full = await cZ.PostAsJsonAsync($"{CuocGoiUrl}/{id}/nghe", new { thiet_bi_id = Guid.NewGuid() });
        Assert.Equal(HttpStatusCode.Conflict, full.StatusCode);
        Assert.Equal("CALL_FULL", (await DocAsync(full)).GetProperty("code").GetString());

        // Ghi nhận hành vi thật: phòng LiveKit không có max_participants nên token (ở đây ký tay, vì API không cấp) vẫn vào được phòng;
        // người vào không phải "đã vào" của cuộc gọi thì webhook participant_joined làm API đuổi ngay.
        var lau = await F.PhongGoi.TaoThongTinVaoAsync(id, z, TimeSpan.FromMinutes(5));
        using var kZ = KhachLiveKit.Vao(lau.Url, lau.Token);
        Assert.True(await kZ.ChoDongAsync("JOINED"), string.Join("|", kZ.Dong));
        Assert.True(await kZ.ChoDongAsync("DISCONNECTED", 15), "Người thứ 4 không nằm trong cuộc gọi mà không bị đuổi.");
        Assert.Equal(LiveKitFixture.NguoiToiDaThoaiNhom, (await F.PhongGoi.LayNguoiTrongPhongAsync(id)).Count);
        await F.PhongGoi.DongPhongAsync(id);
    }

    [LiveKitFact]
    public async Task Bi_loai_khoi_nhom_dang_goi_thi_bi_duoi_khoi_phong_con_lai_van_noi_va_token_cu_khong_vao_lai_duoc()
    {
        var pt = await MySqlDuLieuMau.TaiKhoanAsync("PT");
        var x = await MySqlDuLieuMau.TaiKhoanAsync("X");
        var y = await MySqlDuLieuMau.TaiKhoanAsync("Y");
        var nhom = await MySqlDuLieuMau.NhomChatAsync(pt, x, y);
        var (cPt, cX, cY) = (await F.ClientAsync(pt), await F.ClientAsync(x), await F.ClientAsync(y));
        var (id, url, tokenPt) = await BatDauAsync(cPt, nhom);
        var (_, _, tokenX) = await NgheAsync(cX, id);
        var (_, _, tokenY) = await NgheAsync(cY, id);
        using var kPt = KhachLiveKit.Vao(url, tokenPt);
        using var kX = KhachLiveKit.Vao(url, tokenX);
        using var kY = KhachLiveKit.Vao(url, tokenY);
        Assert.True(await kPt.ChoDongAsync("JOINED") && await kX.ChoDongAsync("JOINED") && await kY.ChoDongAsync("JOINED"));

        // Việc NhomChatService và KetNoiService (chặn) làm sau COMMIT khi một người rời nhóm.
        using (var scope = F.Scope())
        {
            await scope.ServiceProvider.GetRequiredService<ICuocGoiDongKhiChan>().BLDuoiKhiRoiNhomAsync(nhom, y, default);
        }

        Assert.True(await kY.ChoDongAsync("DISCONNECTED"), string.Join("|", kY.Dong));
        Output.WriteLine("Y bị đuổi: " + string.Join("|", kY.Dong));
        Assert.Equal(TrangThaiThanhVienCuocGoi.da_roi, (await ThanhVienAsync(id, y)).trang_thai);
        Assert.DoesNotContain(kPt.Dong, d => d.StartsWith("DISCONNECTED"));
        Assert.DoesNotContain(kX.Dong, d => d.StartsWith("DISCONNECTED"));
        Assert.Equal(TrangThaiCuocGoi.dang_goi, (await CuocGoiAsync(id)).trang_thai);

        // Token đã cấp cho Y còn hạn (300 giây). Mong đợi: nối lại bằng token đó bị đuổi ngay, vì Y không còn trong cuộc gọi.
        using var lai = KhachLiveKit.Vao(url, tokenY);
        await lai.ChoDongAsync("JOINED", 10);
        var daVao = lai.Dong.Any(d => d.StartsWith("JOINED"));
        Output.WriteLine("Y nối lại bằng token cũ: " + string.Join("|", lai.Dong));
        if (daVao)
        {
            Assert.True(await lai.ChoDongAsync("DISCONNECTED", 15), "Người đã bị loại nối lại bằng token cũ mà không bị đuổi lần nữa.");
        }

        Assert.DoesNotContain(y, await F.PhongGoi.LayNguoiTrongPhongAsync(id));
        await F.PhongGoi.DongPhongAsync(id);
    }

    [LiveKitFact]
    public async Task Bi_chan_giua_cuoc_goi_1_1_thi_cuoc_goi_dong_va_token_cu_khong_vao_lai_duoc()
    {
        var (a, b, hoiThoai, ca, cb) = await HaiBanAsync();
        var (id, url, tokenA) = await BatDauAsync(ca, hoiThoai);
        var (_, _, tokenB) = await NgheAsync(cb, id);
        using var kA = KhachLiveKit.Vao(url, tokenA);
        using var kB = KhachLiveKit.Vao(url, tokenB);
        Assert.True(await kA.ChoDongAsync("JOINED") && await kB.ChoDongAsync("JOINED"));

        var chan = await ca.PostAsync($"/api/v1/mob/ket-noi/chan/{b}", null);
        Assert.Equal(HttpStatusCode.OK, chan.StatusCode);
        var cg = await CuocGoiAsync(id);
        Assert.Equal(TrangThaiCuocGoi.ket_thuc, cg.trang_thai);
        Assert.True(await kB.ChoDongAsync("DISCONNECTED"), string.Join("|", kB.Dong));

        // B nối lại bằng token cũ: phòng của cuộc đã kết thúc không được sống lại.
        using var lai = KhachLiveKit.Vao(url, tokenB);
        await lai.ChoDongAsync("JOINED", 10);
        Output.WriteLine("B nối lại bằng token cũ: " + string.Join("|", lai.Dong));
        if (lai.Dong.Any(d => d.StartsWith("JOINED")))
        {
            Assert.True(await lai.ChoDongAsync("DISCONNECTED", 15), "Người bị chặn nối lại phòng của cuộc đã kết thúc mà không bị đuổi.");
        }

        Assert.DoesNotContain(b, await F.PhongGoi.LayNguoiTrongPhongAsync(id));
    }
}
