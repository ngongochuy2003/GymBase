using GymBase.BLThongBao.BLDayThongBao;
using GymBase.ModuleContracts.CuocGoi;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace GymBase.UnitTests.ThongBao;

/// <summary><see cref="ChuongGoiService"/> với FCM giả: gửi tới mọi thiết bị, data ưu tiên cao, TTL theo hạn đổ chuông, gỡ token chết.</summary>
public sealed class ChuongGoiServiceTests
{
    private static ChuongGoiService Tao(ThongBaoKit kit) =>
        new(kit.ThietBis, kit.Sender, kit.HangDoi, kit.Time, NullLogger<ChuongGoiService>.Instance);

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

    [Fact]
    public async Task DoChuongNhieu_MoiNguoiNhanDungThietBiCuaMinh_GuiSongSongCoGioiHan()
    {
        var kit = new ThongBaoKit();
        var cuocGoiId = Guid.CreateVersion7();
        var nguoi = Enumerable.Range(0, 40).Select(_ => Guid.CreateVersion7()).ToList();
        foreach (var n in nguoi)
        {
            await kit.ThemThietBiAsync(n, $"tok-{n}");
        }

        await kit.ThemThietBiAsync(Guid.CreateVersion7(), "tok-nguoi-ngoai");
        var het = ThongBaoKit.Now.AddSeconds(30);
        kit.Sender.KetQuaAsync = async _ =>
        {
            await Task.Delay(20);
            return new KetQuaPush(KetQuaDay.ThanhCong, "m");
        };

        await Tao(kit).BLDoChuongNhieuAsync(
            [.. nguoi.Select(n => new ChuongGoiDen(n, cuocGoiId, Guid.CreateVersion7(), "An", "thoai", het))]);

        Assert.Equal(nguoi.Select(n => $"tok-{n}").Order(), kit.Sender.DaGui.Select(t => t.PushToken).Order());
        Assert.All(kit.Sender.DaGui, t => Assert.Equal($"cuoc_goi:{cuocGoiId}", t.NhomGop));
        Assert.True(kit.Sender.SongSongToiDa > 1, "Phải gửi song song.");
        Assert.True(kit.Sender.SongSongToiDa <= ChuongGoiService.SoGuiSongSongToiDa, $"Song song {kit.Sender.SongSongToiDa}.");
    }

    [Fact]
    public async Task TatChuongNhieu_GuiMoiThietBiCuaCacNguoiDuocChon_GoTokenChet()
    {
        var kit = new ThongBaoKit();
        var cuocGoiId = Guid.CreateVersion7();
        var a = Guid.CreateVersion7();
        var b = Guid.CreateVersion7();
        await kit.ThemThietBiAsync(a, "tok-a");
        var chet = await kit.ThemThietBiAsync(b, "tok-b-chet");
        await kit.ThemThietBiAsync(Guid.CreateVersion7(), "tok-khac");
        kit.Sender.KetQua = tin => new KetQuaPush(tin.PushToken == "tok-b-chet" ? KetQuaDay.TokenChet : KetQuaDay.ThanhCong);

        await Tao(kit).BLTatChuongNhieuAsync([a, b], cuocGoiId, "dang_goi", null);

        Assert.Equal(["tok-a", "tok-b-chet"], kit.Sender.DaGui.Select(t => t.PushToken).Order());
        Assert.All(kit.Sender.DaGui, t => Assert.Equal("dang_goi", t.DuLieuThem!["trang_thai"]));
        Assert.Null((await kit.ThietBis.DLGetByIdAsync(chet.Id, default))!.push_token);
    }

    [Fact]
    public async Task DoChuong_KemKhoaChoServiceFcmNativeCuaApp_ChuongHienKhiTatApp()
    {
        var kit = new ThongBaoKit();
        var nguoi = Guid.CreateVersion7();
        await kit.ThemThietBiAsync(nguoi, "tok");
        var chuong = Chuong(nguoi);

        await Tao(kit).BLDoChuongAsync(chuong);

        var du = kit.Sender.DaGui.Single().DuLieuThem!;
        Assert.Equal("incomingCall", du["messageType"]);
        using var json = System.Text.Json.JsonDocument.Parse(du["incomingCall"]);
        var goc = json.RootElement;
        Assert.Equal(chuong.CuocGoiId.ToString(), goc.GetProperty("eventId").GetString());
        Assert.Equal(chuong.CuocGoiId.ToString(), goc.GetProperty("serverCallId").GetString());
        Assert.True(goc.GetProperty("hasVideo").GetBoolean());
        Assert.Equal("An", goc.GetProperty("caller").GetProperty("displayName").GetString());
        Assert.Equal(chuong.NguoiGoiId.ToString(), goc.GetProperty("caller").GetProperty("id").GetString());
    }

    [Theory]
    [InlineData("dang_goi", null, "answeredElsewhere")]
    [InlineData("ket_thuc", "huy", "remoteEnded")]
    [InlineData("ket_thuc", "nho", "unanswered")]
    [InlineData("ket_thuc", "tu_choi", "declinedElsewhere")]
    [InlineData("ket_thuc", "loi", "failed")]
    public async Task TatChuong_KemKhoaTatChuongCuaServiceFcmNativeVaLyDo(string trangThai, string? ketQua, string lyDo)
    {
        var kit = new ThongBaoKit();
        var nguoi = Guid.CreateVersion7();
        var cuocGoiId = Guid.CreateVersion7();
        await kit.ThemThietBiAsync(nguoi, "tok");

        await Tao(kit).BLTatChuongAsync(nguoi, cuocGoiId, trangThai, ketQua);

        var du = kit.Sender.DaGui.Single().DuLieuThem!;
        Assert.Equal("callEnded", du["messageType"]);
        using var json = System.Text.Json.JsonDocument.Parse(du["callEnded"]);
        Assert.Equal(cuocGoiId.ToString(), json.RootElement.GetProperty("serverCallId").GetString());
        Assert.Equal(lyDo, json.RootElement.GetProperty("reason").GetString());
        Assert.False(string.IsNullOrWhiteSpace(json.RootElement.GetProperty("eventId").GetString()));
    }

    [Fact]
    public async Task TatChuongNhieu_BoQuaThietBiVuaNghe_ThietBiKhacCuaCungNguoiVanNhan()
    {
        var kit = new ThongBaoKit();
        var nguoi = Guid.CreateVersion7();
        await kit.ThemThietBiAsync(nguoi, "tok-may-nghe", ma: "may-nghe");
        await kit.ThemThietBiAsync(nguoi, "tok-may-khac", ma: "may-khac");

        await Tao(kit).BLTatChuongNhieuAsync([nguoi], Guid.CreateVersion7(), "dang_goi", null, "may-nghe");

        Assert.Equal(["tok-may-khac"], kit.Sender.DaGui.Select(t => t.PushToken));
    }

    [Fact]
    public async Task DoChuongNhieu_DanhSachRong_KhongLamGi()
    {
        var kit = new ThongBaoKit();

        await Tao(kit).BLDoChuongNhieuAsync([]);

        Assert.Empty(kit.Sender.DaGui);
    }
}
