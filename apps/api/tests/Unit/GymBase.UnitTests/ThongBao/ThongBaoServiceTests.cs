using GymBase.Base.Exceptions;
using GymBase.BLThongBao.BLThongBao;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.ThongBao;
using Xunit;

namespace GymBase.UnitTests.ThongBao;

public sealed class ThongBaoServiceTests
{
    private static readonly DateTime Now = ThongBaoKit.Now;
    private readonly ThongBaoKit _kit = new();
    private readonly Guid _tk = Guid.NewGuid();

    private ThongBaoService Service() => new(_kit.ThongBaos, _kit.CaiDats, _kit.Time);

    private static TaoThongBaoRequest Req(Guid tk, string loai = "danh_gia", string ma = "tin_nhan:1", DateTime? duKien = null) =>
        new(tk, loai, "Bạn có tin nhắn mới", "chi tiết", "tin_nhan", Guid.NewGuid(), ma, duKien);

    private async Task<thong_bao> LayAsync(Guid id) => (await _kit.ThongBaos.DLGetByIdAsync(id, default))!;

    [Fact]
    public async Task CaiDat_ChuaCoDongThiMoiLoaiDeuBat()
    {
        var caiDat = await Service().BLLayCaiDatAsync(_tk);

        Assert.Equal(Enum.GetNames<LoaiThongBao>(), caiDat.Select(c => c.loai_thong_bao));
        Assert.All(caiDat, c => Assert.True(c.bat));
    }

    [Fact]
    public async Task CaiDat_TatRoiBatLai_GiuMotDongVaKhongDoiCuaNguoiKhac()
    {
        await Service().BLDoiCaiDatAsync(_tk, "danh_gia", false);

        Assert.False((await Service().BLLayCaiDatAsync(_tk)).Single(c => c.loai_thong_bao == "danh_gia").bat);
        Assert.All(await Service().BLLayCaiDatAsync(Guid.NewGuid()), c => Assert.True(c.bat));

        await Service().BLDoiCaiDatAsync(_tk, "danh_gia", true);

        var dong = Assert.Single(await _kit.CaiDats.DLFindByTaiKhoanAsync(_tk));
        Assert.True(dong.bat);
    }

    [Theory]
    [InlineData("khong_co")]
    [InlineData("3")]
    [InlineData("Danh_Gia")]
    public async Task CaiDat_LoaiKhongHopLeThiTuChoi(string loai)
    {
        await Assert.ThrowsAsync<ValidationFailedException>(() => Service().BLDoiCaiDatAsync(_tk, loai, false));
        Assert.Empty(await _kit.CaiDats.DLFindByTaiKhoanAsync(_tk));
    }

    [Theory]
    [InlineData("tin_nhan", KenhThongBao.push)]
    [InlineData("danh_gia", KenhThongBao.push)]
    [InlineData("loi_moi_lo_trinh", KenhThongBao.push)]
    [InlineData("check_in", KenhThongBao.push)]
    [InlineData("cap_nhat_lo_trinh", KenhThongBao.push)]
    [InlineData("nhac_can_nang", KenhThongBao.local)]
    [InlineData("nhac_anh_co_the", KenhThongBao.local)]
    [InlineData("nhac_an", KenhThongBao.local)]
    [InlineData("nhac_tap", KenhThongBao.local)]
    public async Task Create_ChoosesTheChannelByType(string loai, KenhThongBao kenh)
    {
        var id = await Service().BLTaoAsync(Req(_tk, loai));

        var tb = await LayAsync(id);
        Assert.Equal(kenh, tb.kenh);
        Assert.Equal(TrangThaiGui.cho_gui, tb.trang_thai_gui);
        Assert.Equal(Now, tb.thoi_diem_du_kien);
        Assert.Equal(Now, tb.ngay_tao);
        Assert.Null(tb.ngay_da_doc);
    }

    [Fact]
    public async Task Create_WithADisabledChannel_StillWritesTheRow_ButWithoutABell()
    {
        await _kit.CaiDats.DLInsertAsync(new cai_dat_thong_bao { tai_khoan_id = _tk, loai_thong_bao = LoaiThongBao.danh_gia, bat = false, ngay_tao = Now }, default);

        var id = await Service().BLTaoAsync(Req(_tk));

        Assert.Equal(KenhThongBao.chi_hop_thu, (await LayAsync(id)).kenh);
        Assert.Equal(1, await Service().BLDemChuaDocAsync(_tk));
    }

    [Fact]
    public async Task Create_WithAnotherTypeDisabled_DoesNotAffectThisType()
    {
        await _kit.CaiDats.DLInsertAsync(new cai_dat_thong_bao { tai_khoan_id = _tk, loai_thong_bao = LoaiThongBao.danh_gia, bat = false, ngay_tao = Now }, default);

        var id = await Service().BLTaoAsync(Req(_tk, "tin_nhan"));

        Assert.Equal(KenhThongBao.push, (await LayAsync(id)).kenh);
    }

    [Fact]
    public async Task Create_WithTheSameDedupKey_ReturnsTheExistingRow()
    {
        var a = await Service().BLTaoAsync(Req(_tk, ma: "tin_nhan:7"));
        var b = await Service().BLTaoAsync(Req(_tk, ma: "tin_nhan:7"));
        var khac = await Service().BLTaoAsync(Req(Guid.NewGuid(), ma: "tin_nhan:7"));

        Assert.Equal(a, b);
        Assert.NotEqual(a, khac);
    }

    [Theory]
    [InlineData("khong_co_loai", "t", "ma")]
    [InlineData("tin_nhan", "", "ma")]
    [InlineData("tin_nhan", "t", "")]
    public async Task Create_RejectsBadInput(string loai, string tieuDe, string ma)
    {
        await Assert.ThrowsAsync<ValidationFailedException>(() =>
            Service().BLTaoAsync(new TaoThongBaoRequest(_tk, loai, tieuDe, null, null, null, ma)));
    }

    [Fact]
    public async Task Inbox_ShowsOnlyOwnRowsThatAreDue_NewestFirst()
    {
        var cu = await Service().BLTaoAsync(Req(_tk, ma: "a", duKien: Now.AddHours(-2)));
        var moi = await Service().BLTaoAsync(Req(_tk, ma: "b", duKien: Now.AddHours(-1)));
        await Service().BLTaoAsync(Req(_tk, "nhac_tap", ma: "c", duKien: Now.AddHours(3)));
        await Service().BLTaoAsync(Req(Guid.NewGuid(), ma: "d"));

        var hopThu = await Service().BLLayHopThuAsync(_tk, false, 0, 20);

        Assert.Equal([moi, cu], hopThu.Data.Select(t => t.Id));
        Assert.False(hopThu.ConNua);
    }

    [Fact]
    public async Task Inbox_ExcludesChatMessages_FromListUnreadCountAndMarkAll()
    {
        await _kit.ThemThongBaoAsync(_tk, LoaiThongBao.tin_nhan);
        var khac = await _kit.ThemThongBaoAsync(_tk, LoaiThongBao.danh_gia);

        var hopThu = await Service().BLLayHopThuAsync(_tk, false, 0, 20);

        Assert.Equal([khac.Id], hopThu.Data.Select(t => t.Id));
        Assert.Equal(1, await Service().BLDemChuaDocAsync(_tk));
        Assert.Equal(1, await Service().BLDanhDauTatCaDaDocAsync(_tk));
    }

    [Fact]
    public async Task CancelPending_CancelsRowsOfManyAccountsInOneCall()
    {
        var khac = Guid.NewGuid();
        var nguoiNgoai = Guid.NewGuid();
        var a = await Service().BLTaoAsync(Req(_tk, ma: "tin_nhan:x"));
        var b = await Service().BLTaoAsync(Req(khac, ma: "tin_nhan:x"));
        var c = await Service().BLTaoAsync(Req(nguoiNgoai, ma: "tin_nhan:x"));

        Assert.Equal(2, await Service().BLHuyChoGuiAsync([_tk, khac], "tin_nhan:x"));

        Assert.Equal(TrangThaiGui.huy, (await LayAsync(a)).trang_thai_gui);
        Assert.Equal(TrangThaiGui.huy, (await LayAsync(b)).trang_thai_gui);
        Assert.Equal(TrangThaiGui.cho_gui, (await LayAsync(c)).trang_thai_gui);
    }

    [Fact]
    public async Task Create_ChatTypeDisabled_WritesNoOrphanRow()
    {
        await _kit.CaiDats.DLInsertAsync(new cai_dat_thong_bao { tai_khoan_id = _tk, loai_thong_bao = LoaiThongBao.tin_nhan, bat = false, ngay_tao = Now }, default);

        var id = await Service().BLTaoAsync(Req(_tk, "tin_nhan", ma: "tin_nhan:off"));

        Assert.Equal(Guid.Empty, id);
        Assert.Null(await _kit.ThongBaos.DLFindByMaChongTrungAsync(_tk, "tin_nhan:off", default));
    }

    [Fact]
    public async Task CancelPending_CancelsOnlyRowsStillWaiting()
    {
        var id = await Service().BLTaoAsync(Req(_tk, ma: "tin_nhan:a"));
        var daGui = await Service().BLTaoAsync(Req(_tk, ma: "tin_nhan:b"));
        var dong = await LayAsync(daGui);
        dong.trang_thai_gui = TrangThaiGui.da_gui;
        await _kit.ThongBaos.DLUpdateAsync(dong, default);

        Assert.Equal(1, await Service().BLHuyChoGuiAsync([_tk], "tin_nhan:a"));
        Assert.Equal(0, await Service().BLHuyChoGuiAsync([_tk], "tin_nhan:b"));
        Assert.Equal(0, await Service().BLHuyChoGuiAsync([_tk], "tin_nhan:a"));
        Assert.Equal(0, await Service().BLHuyChoGuiAsync([], "tin_nhan:a"));

        Assert.Equal(TrangThaiGui.huy, (await LayAsync(id)).trang_thai_gui);
        Assert.Equal(TrangThaiGui.da_gui, (await LayAsync(daGui)).trang_thai_gui);
    }

    [Fact]
    public async Task CancelPendingByObject_CancelsOnlyWaitingRowsOfThatAccountAndObject()
    {
        var hoiThoai = Guid.NewGuid();
        var khac = Guid.NewGuid();
        TaoThongBaoRequest Cua(Guid tk, Guid doiTuong, string ma) =>
            new(tk, "tin_nhan", "Tên", "Nội dung", "tin_nhan", doiTuong, ma);
        var cho = await Service().BLTaoAsync(Cua(_tk, hoiThoai, "tin_nhan:1"));
        var chatKhac = await Service().BLTaoAsync(Cua(_tk, Guid.NewGuid(), "tin_nhan:2"));
        var nguoiKhac = await Service().BLTaoAsync(Cua(khac, hoiThoai, "tin_nhan:1"));
        var daGui = await Service().BLTaoAsync(Cua(_tk, hoiThoai, "tin_nhan:3"));
        var dong = await LayAsync(daGui);
        dong.trang_thai_gui = TrangThaiGui.da_gui;
        await _kit.ThongBaos.DLUpdateAsync(dong, default);

        Assert.Equal(1, await Service().BLHuyChoGuiTheoDoiTuongAsync(_tk, "tin_nhan", hoiThoai));
        Assert.Equal(0, await Service().BLHuyChoGuiTheoDoiTuongAsync(_tk, "tin_nhan", hoiThoai));

        Assert.Equal(TrangThaiGui.huy, (await LayAsync(cho)).trang_thai_gui);
        Assert.Equal(TrangThaiGui.cho_gui, (await LayAsync(chatKhac)).trang_thai_gui);
        Assert.Equal(TrangThaiGui.cho_gui, (await LayAsync(nguoiKhac)).trang_thai_gui);
        Assert.Equal(TrangThaiGui.da_gui, (await LayAsync(daGui)).trang_thai_gui);
    }

    [Fact]
    public async Task Inbox_PagesWithOffset_AndTellsWhetherMoreRemain()
    {
        for (var i = 0; i < 5; i++)
        {
            await Service().BLTaoAsync(Req(_tk, ma: $"m{i}", duKien: Now.AddMinutes(-i)));
        }

        var trang1 = await Service().BLLayHopThuAsync(_tk, false, 0, 2);
        var trang2 = await Service().BLLayHopThuAsync(_tk, false, 2, 2);
        var trang3 = await Service().BLLayHopThuAsync(_tk, false, 4, 2);

        Assert.Equal(2, trang1.Data.Count);
        Assert.True(trang1.ConNua);
        Assert.Equal(2, trang2.Data.Count);
        Assert.True(trang2.ConNua);
        Assert.Single(trang3.Data);
        Assert.False(trang3.ConNua);
        Assert.Equal(5, trang1.Data.Concat(trang2.Data).Concat(trang3.Data).Select(t => t.Id).Distinct().Count());
    }

    [Fact]
    public async Task Inbox_CanFilterUnreadOnly_AndMarkReadIsOwnerOnly()
    {
        var a = await Service().BLTaoAsync(Req(_tk, ma: "a"));
        var b = await Service().BLTaoAsync(Req(_tk, ma: "b"));

        await Service().BLDanhDauDaDocAsync(_tk, a);

        var chuaDoc = await Service().BLLayHopThuAsync(_tk, true, 0, 20);
        Assert.Equal([b], chuaDoc.Data.Select(t => t.Id));
        Assert.Equal(1, await Service().BLDemChuaDocAsync(_tk));

        await Assert.ThrowsAsync<NotFoundException>(() => Service().BLDanhDauDaDocAsync(Guid.NewGuid(), b));
        await Assert.ThrowsAsync<NotFoundException>(() => Service().BLDanhDauDaDocAsync(_tk, Guid.NewGuid()));
    }

    [Fact]
    public async Task MarkRead_IsIdempotent_AndKeepsTheFirstReadTime()
    {
        var a = await Service().BLTaoAsync(Req(_tk));
        await Service().BLDanhDauDaDocAsync(_tk, a);
        _kit.Time.Now = Now.AddHours(1);

        await Service().BLDanhDauDaDocAsync(_tk, a);

        Assert.Equal(Now, (await LayAsync(a)).ngay_da_doc);
    }

    [Fact]
    public async Task MarkAllRead_OnlyTouchesTheCallersVisibleRows()
    {
        await Service().BLTaoAsync(Req(_tk, ma: "a"));
        await Service().BLTaoAsync(Req(_tk, ma: "b"));
        var henGio = await Service().BLTaoAsync(Req(_tk, "nhac_tap", ma: "c", duKien: Now.AddHours(2)));
        var nguoiKhac = await Service().BLTaoAsync(Req(Guid.NewGuid(), ma: "d"));

        var dem = await Service().BLDanhDauTatCaDaDocAsync(_tk);

        Assert.Equal(2, dem);
        Assert.Null((await LayAsync(henGio)).ngay_da_doc);
        Assert.Null((await LayAsync(nguoiKhac)).ngay_da_doc);
        Assert.Equal(0, await Service().BLDemChuaDocAsync(_tk));
    }

    [Fact]
    public async Task InboxItem_ExposesDetailForTheApp_ButNotInternalQueueFields()
    {
        await Service().BLTaoAsync(Req(_tk));

        var item = (await Service().BLLayHopThuAsync(_tk, false, 0, 20)).Data.Single();

        Assert.Equal("danh_gia", item.LoaiThongBao);
        Assert.Equal("chi tiết", item.NoiDung);
        Assert.False(item.DaDoc);
        Assert.Null(typeof(ThongBaoDto).GetProperty("SoLanThu"));
        Assert.Null(typeof(ThongBaoDto).GetProperty("MaChongTrung"));
    }
}
