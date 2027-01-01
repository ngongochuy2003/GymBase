using GymBase.BLThongBao.BLDayThongBao;
using GymBase.ModuleContracts.CuocGoi;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace GymBase.UnitTests.ThongBao;

/// <summary>Chuông gửi hỏng vì mạng được gửi lại ở nền, nhưng không đổ chuông lại cuộc gọi đã tắt chuông hoặc đã hết hạn.</summary>
public sealed class GuiLaiChuongServiceTests
{
    private static readonly KetQuaPush MatMang = new(KetQuaDay.LoiTam, Loi: "NETWORK");
    private static readonly KetQuaPush DaGui = new(KetQuaDay.ThanhCong);

    private readonly ThongBaoKit _kit = new();
    private readonly Guid _nguoi = Guid.CreateVersion7();

    public GuiLaiChuongServiceTests() => _kit.Options.NghiGiuaHaiLanGuiLaiChuongMs = 1;

    private ChuongGoiService ChuongGoi() =>
        new(_kit.ThietBis, _kit.Sender, _kit.HangDoi, _kit.Time, NullLogger<ChuongGoiService>.Instance);

    private GuiLaiChuongService GuiLai() => new(
        _kit.Sender, _kit.ThietBis, _kit.HangDoi, _kit.Time,
        Microsoft.Extensions.Options.Options.Create(_kit.Options), NullLogger<GuiLaiChuongService>.Instance);

    private ChuongGoiDen Chuong() =>
        new(_nguoi, Guid.CreateVersion7(), Guid.CreateVersion7(), "An", "thoai", ThongBaoKit.Now.AddSeconds(30));

    /// <summary>Việc đang chờ trong hàng đợi, lấy ra không chờ thêm.</summary>
    private async Task<List<ViecGuiLaiChuong>> LayViecAsync()
    {
        var viecs = new List<ViecGuiLaiChuong>();
        using var het = new CancellationTokenSource(TimeSpan.FromMilliseconds(100));
        try
        {
            await foreach (var viec in _kit.HangDoi.DocAsync(het.Token))
            {
                viecs.Add(viec);
            }
        }
        catch (OperationCanceledException)
        {
            // Hết việc.
        }

        return viecs;
    }

    [Theory]
    [InlineData(KetQuaDay.ThanhCong, 0)]
    [InlineData(KetQuaDay.TokenChet, 0)]
    [InlineData(KetQuaDay.LoiCauHinh, 0)]
    [InlineData(KetQuaDay.LoiTam, 1)]
    public async Task DoChuong_ChiLoiTamMoiXepHangGuiLai(KetQuaDay ket, int soViec)
    {
        await _kit.ThemThietBiAsync(_nguoi, "tok");
        _kit.Sender.KetQua = _ => new KetQuaPush(ket);

        await ChuongGoi().BLDoChuongAsync(Chuong());

        Assert.Equal(soViec, (await LayViecAsync()).Count);
    }

    [Fact]
    public async Task DoChuong_HetGioCho_XepHangGuiLaiThayViBo()
    {
        await _kit.ThemThietBiAsync(_nguoi, "tok");
        using var heGio = new CancellationTokenSource();
        _kit.Sender.KetQuaAsync = _ => throw new OperationCanceledException();
        await heGio.CancelAsync();

        await ChuongGoi().BLDoChuongAsync(Chuong(), heGio.Token);

        var viec = Assert.Single(await LayViecAsync());
        Assert.Equal(ThongBaoKit.Now.AddSeconds(30), viec.HetHan);
    }

    [Fact]
    public async Task GuiLai_MangLoiRoiDuoc_GuiToiKhiThanhCongVoiTtlConLai()
    {
        await _kit.ThemThietBiAsync(_nguoi, "tok");
        var lan = 0;
        _kit.Sender.KetQua = _ =>
        {
            _kit.Time.Now = _kit.Time.Now.AddSeconds(5);
            return ++lan < 4 ? MatMang : DaGui;
        };
        await ChuongGoi().BLDoChuongAsync(Chuong());

        await GuiLai().BLGuiLaiAsync(Assert.Single(await LayViecAsync()), CancellationToken.None);

        Assert.Equal([30, 25, 20, 15], _kit.Sender.DaGui.Select(t => t.Ttl.TotalSeconds));
    }

    [Fact]
    public async Task GuiLai_MangLoiMai_DungKhiHetHanDoChuong()
    {
        await _kit.ThemThietBiAsync(_nguoi, "tok");
        _kit.Sender.KetQua = _ =>
        {
            _kit.Time.Now = _kit.Time.Now.AddSeconds(10);
            return MatMang;
        };
        await ChuongGoi().BLDoChuongAsync(Chuong());

        await GuiLai().BLGuiLaiAsync(Assert.Single(await LayViecAsync()), CancellationToken.None);

        Assert.Equal(3, _kit.Sender.DaGui.Count);
    }

    [Fact]
    public async Task GuiLai_CuocGoiDaTatChuong_KhongDoChuongLai_NhungTinTatChuongVanGuiLai()
    {
        await _kit.ThemThietBiAsync(_nguoi, "tok");
        _kit.Sender.KetQua = _ => MatMang;
        var chuong = Chuong();
        await ChuongGoi().BLDoChuongAsync(chuong);
        await ChuongGoi().BLTatChuongAsync(_nguoi, chuong.CuocGoiId, "ket_thuc", "huy");
        _kit.Sender.DaGui.Clear();
        _kit.Sender.KetQua = _ => DaGui;

        foreach (var viec in await LayViecAsync())
        {
            await GuiLai().BLGuiLaiAsync(viec, CancellationToken.None);
        }

        Assert.Equal(ChuongGoiService.LoaiTatChuong, Assert.Single(_kit.Sender.DaGui).LoaiThongBao);
    }

    [Fact]
    public async Task GuiLai_TatChuongGiuaLucDangGui_DungNgay()
    {
        await _kit.ThemThietBiAsync(_nguoi, "tok");
        _kit.Sender.KetQua = _ => MatMang;
        var chuong = Chuong();
        await ChuongGoi().BLDoChuongAsync(chuong);
        _kit.Sender.DaGui.Clear();
        _kit.Sender.KetQua = _ =>
        {
            _kit.HangDoi.DanhDauTatChuong(chuong.CuocGoiId, _nguoi);
            return MatMang;
        };

        await GuiLai().BLGuiLaiAsync(Assert.Single(await LayViecAsync()), CancellationToken.None);

        Assert.Single(_kit.Sender.DaGui);
    }

    [Fact]
    public async Task GuiLai_TokenChet_GoTokenVaDung()
    {
        var thietBi = await _kit.ThemThietBiAsync(_nguoi, "tok");
        _kit.Sender.KetQua = _ => MatMang;
        await ChuongGoi().BLDoChuongAsync(Chuong());
        _kit.Sender.KetQua = _ => new KetQuaPush(KetQuaDay.TokenChet);

        await GuiLai().BLGuiLaiAsync(Assert.Single(await LayViecAsync()), CancellationToken.None);

        Assert.Equal(2, _kit.Sender.DaGui.Count);
        Assert.Null((await _kit.ThietBis.DLGetByIdAsync(thietBi.Id, default))!.push_token);
    }
}
