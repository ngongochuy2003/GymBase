using GymBase.BLThongBao.BLDayThongBao;
using GymBase.ModuleContracts.CuocGoi;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace GymBase.UnitTests.ThongBao;

/// <summary><see cref="ChuongGoiService"/> với FCM giả: gửi tới mọi thiết bị, data ưu tiên cao, TTL theo hạn đổ chuông, gỡ token chết.</summary>
public sealed class ChuongGoiServiceTests
{
    private static ChuongGoiService Tao(ThongBaoKit kit) =>
        new(kit.ThietBis, kit.Sender, kit.Time, NullLogger<ChuongGoiService>.Instance);

    private static ChuongGoiDen Chuong(Guid nguoiNhan, int giayConLai = 30) =>
        new(nguoiNhan, Guid.CreateVersion7(), Guid.CreateVersion7(), "An", "video", ThongBaoKit.Now.AddSeconds(giayConLai));

    [Fact]
    public async Task DoChuong_MoiThietBiHoatDongDeuNhanTinDataUuTienCao()
    {
        var kit = new ThongBaoKit();
        var nguoi = Guid.CreateVersion7();
        await kit.ThemThietBiAsync(nguoi, "tok-1");
        await kit.ThemThietBiAsync(nguoi, "tok-2");
        await kit.ThemThietBiAsync(nguoi, "tok-tat", hoatDong: false);
        await kit.ThemThietBiAsync(nguoi, null);
        await kit.ThemThietBiAsync(Guid.CreateVersion7(), "tok-nguoi-khac");
        var chuong = Chuong(nguoi);

        await Tao(kit).BLDoChuongAsync(chuong);

        Assert.Equal(["tok-1", "tok-2"], kit.Sender.DaGui.Select(t => t.PushToken).Order());
        foreach (var tin in kit.Sender.DaGui)
        {
            Assert.True(tin.ChiDuLieu);
            Assert.Equal(UuTienPush.Cao, tin.UuTien);
            Assert.Equal(TimeSpan.FromSeconds(30), tin.Ttl);
            Assert.Equal($"cuoc_goi:{chuong.CuocGoiId}", tin.NhomGop);
            Assert.Equal("cuoc_goi", tin.LoaiThongBao);
            Assert.Equal(chuong.CuocGoiId, tin.DoiTuongId);
            Assert.Equal(chuong.CuocGoiId.ToString(), tin.DuLieuThem!["cuoc_goi_id"]);
            Assert.Equal("An", tin.DuLieuThem["ten_nguoi_goi"]);
            Assert.Equal("video", tin.DuLieuThem["loai"]);
        }
    }

    [Fact]
    public async Task DoChuong_TtlLaPhanConLaiCuaHanDoChuong_ToiThieuMotGiay()
    {
        var kit = new ThongBaoKit();
        var nguoi = Guid.CreateVersion7();
        await kit.ThemThietBiAsync(nguoi, "tok");

        await Tao(kit).BLDoChuongAsync(Chuong(nguoi, giayConLai: 12));
        await Tao(kit).BLDoChuongAsync(Chuong(nguoi, giayConLai: -5));

        Assert.Equal([TimeSpan.FromSeconds(12), TimeSpan.FromSeconds(1)], kit.Sender.DaGui.Select(t => t.Ttl));
    }

    [Fact]
    public async Task DoChuong_KhongCoThietBi_KhongGuiGiVaKhongLoi()
    {
        var kit = new ThongBaoKit();

        await Tao(kit).BLDoChuongAsync(Chuong(Guid.CreateVersion7()));

        Assert.Empty(kit.Sender.DaGui);
    }

    [Fact]
    public async Task DoChuong_TokenChet_GoTokenCuaThietBiDo_ThietBiKhacVanDuocGui()
    {
        var kit = new ThongBaoKit();
        var nguoi = Guid.CreateVersion7();
        var chet = await kit.ThemThietBiAsync(nguoi, "tok-chet");
        var song = await kit.ThemThietBiAsync(nguoi, "tok-song");
        kit.Sender.KetQua = tin => new KetQuaPush(tin.PushToken == "tok-chet" ? KetQuaDay.TokenChet : KetQuaDay.ThanhCong);

        await Tao(kit).BLDoChuongAsync(Chuong(nguoi));

        Assert.Equal(2, kit.Sender.DaGui.Count);
        Assert.Null((await kit.ThietBis.DLGetByIdAsync(chet.Id, default))!.push_token);
        Assert.Equal("tok-song", (await kit.ThietBis.DLGetByIdAsync(song.Id, default))!.push_token);
    }

    [Fact]
    public async Task DoChuong_SenderNemLoiOMotThietBi_ThietBiKhacVanDuocGui()
    {
        var kit = new ThongBaoKit();
        var nguoi = Guid.CreateVersion7();
        await kit.ThemThietBiAsync(nguoi, "tok-hong");
        await kit.ThemThietBiAsync(nguoi, "tok-tot");
        kit.Sender.KetQua = tin => tin.PushToken == "tok-hong" ? throw new HttpRequestException("mạng đứt") : new KetQuaPush(KetQuaDay.ThanhCong);

        await Tao(kit).BLDoChuongAsync(Chuong(nguoi));

        Assert.Equal(2, kit.Sender.DaGui.Count);
    }

    [Fact]
    public async Task TatChuong_GuiTinDataGopCungCuocGoiKemTrangThai()
    {
        var kit = new ThongBaoKit();
        var nguoi = Guid.CreateVersion7();
        var cuocGoiId = Guid.CreateVersion7();
        await kit.ThemThietBiAsync(nguoi, "tok-1");
        await kit.ThemThietBiAsync(nguoi, "tok-2");

        await Tao(kit).BLTatChuongAsync(nguoi, cuocGoiId, "ket_thuc", "huy");

        Assert.Equal(2, kit.Sender.DaGui.Count);
        foreach (var tin in kit.Sender.DaGui)
        {
            Assert.True(tin.ChiDuLieu);
            Assert.Equal(UuTienPush.Cao, tin.UuTien);
            Assert.Equal("cuoc_goi_thay_doi", tin.LoaiThongBao);
            Assert.Equal($"cuoc_goi:{cuocGoiId}", tin.NhomGop);
            Assert.Equal("ket_thuc", tin.DuLieuThem!["trang_thai"]);
            Assert.Equal("huy", tin.DuLieuThem["ket_qua"]);
        }
    }
}
