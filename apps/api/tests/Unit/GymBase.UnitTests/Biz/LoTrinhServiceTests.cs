using GymBase.Base.Auth;
using GymBase.Base.Exceptions;
using GymBase.BLBiz.BLLoTrinh;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.ThongBao;
using GymBase.TestDoubles;
using Xunit;

namespace GymBase.UnitTests.Biz;

public sealed class LoTrinhServiceTests
{
    private sealed class TestCurrentUser : ICurrentUser
    {
        public Guid? UserId { get; set; }
        public string? UserName { get; set; }
        public Guid? SessionId { get; set; }
    }

    private sealed class FixedTimeProvider(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }

    private sealed class FakeThongBaoTao : IThongBaoTao
    {
        public List<TaoThongBaoRequest> Requests { get; } = [];

        public Task<Guid> BLTaoAsync(TaoThongBaoRequest request, CancellationToken ct = default)
        {
            Requests.Add(request);
            return Task.FromResult(Guid.CreateVersion7());
        }
    }

    private sealed class Fixture
    {
        public TestCurrentUser CurrentUser { get; } = new();
        public FixedTimeProvider Time { get; } = new(new DateTimeOffset(2026, 11, 30, 10, 0, 0, TimeSpan.Zero));
        public InMemoryHoSoNguoiDungStore HoSoStore { get; } = new();
        public InMemoryChiSoCoTheStore ChiSoStore { get; } = new();
        public InMemoryStore<ket_ban> KetBanStore { get; } = new();
        public InMemoryChanTaiKhoanStore ChanStore { get; } = new();
        public InMemoryStore<lo_trinh> LoTrinhStore { get; } = new();
        public InMemoryLoTrinhThanhVienRepository ThanhVienRepo { get; } = new();
        public FakeThongBaoTao ThongBao { get; } = new();
        public LoTrinhService Service { get; }

        public Fixture()
        {
            Service = new LoTrinhService(
                new InMemoryLoTrinhRepository(LoTrinhStore),
                ThanhVienRepo,
                new InMemoryKetBanRepository(KetBanStore),
                new InMemoryChanTaiKhoanRepository(ChanStore),
                new InMemoryHoSoNguoiDungRepository(HoSoStore, ChiSoStore),
                ThongBao,
                new NoOpGiaoDich(),
                CurrentUser,
                Time,
                new TaoLoTrinhValidator());
        }

        public Guid SeedHoSo(string ten, LoaiNguoiDung loai)
        {
            var id = Guid.CreateVersion7();
            HoSoStore.Set(new ho_so_nguoi_dung
            {
                tai_khoan_id = id,
                ten_hien_thi = ten,
                loai_nguoi_dung = loai,
                ngay_tao = Time.GetUtcNow().UtcDateTime,
            });
            return id;
        }

        public void SeedKetBan(Guid a, Guid b, TrangThaiKetBan trangThai)
        {
            KetBanStore.TryAdd(new ket_ban
            {
                Id = Guid.CreateVersion7(),
                nguoi_gui_id = a,
                nguoi_nhan_id = b,
                trang_thai = trangThai,
                ngay_gui = Time.GetUtcNow().UtcDateTime,
            });
        }
    }

    [Fact]
    public async Task BanBeDuDieuKien_ChiLayBanBeDaChapNhanCoVaiTroHocVienHoacCaHai()
    {
        var f = new Fixture();
        var pt = f.SeedHoSo("PT", LoaiNguoiDung.pt);
        var hvBan = f.SeedHoSo("HV Ban", LoaiNguoiDung.hoc_vien);
        var caHaiBan = f.SeedHoSo("Ca Hai Ban", LoaiNguoiDung.ca_hai);
        var ptBan = f.SeedHoSo("PT Ban", LoaiNguoiDung.pt);
        var hvCho = f.SeedHoSo("HV Cho", LoaiNguoiDung.hoc_vien);

        f.SeedKetBan(pt, hvBan, TrangThaiKetBan.da_chap_nhan);
        f.SeedKetBan(pt, caHaiBan, TrangThaiKetBan.da_chap_nhan);
        f.SeedKetBan(pt, ptBan, TrangThaiKetBan.da_chap_nhan);
        f.SeedKetBan(pt, hvCho, TrangThaiKetBan.cho_phan_hoi);

        f.CurrentUser.UserId = pt;
        var list = await f.Service.BLLayBanBeDuDieuKienAsync(CancellationToken.None);

        Assert.Equal(2, list.Count);
        Assert.Contains(list, x => x.tai_khoan_id == hvBan);
        Assert.Contains(list, x => x.tai_khoan_id == caHaiBan);
    }

    [Fact]
    public async Task MoiVaChapNhanLoTrinh_KiemTraDieuKienVaPhamViChiaSe()
    {
        var f = new Fixture();
        var pt = f.SeedHoSo("PT", LoaiNguoiDung.pt);
        var hv = f.SeedHoSo("HV", LoaiNguoiDung.hoc_vien);
        var la = f.SeedHoSo("Nguoi La", LoaiNguoiDung.hoc_vien);
        f.SeedKetBan(pt, hv, TrangThaiKetBan.da_chap_nhan);

        f.CurrentUser.UserId = pt;
        var lt = await f.Service.BLTaoLoTrinhAsync(
            new TaoLoTrinhDto(
                "Giảm mỡ 8 tuần",
                LoaiLoTrinh.don,
                "Mô tả",
                new DateOnly(2026, 12, 1),
                new DateOnly(2027, 1, 25)),
            CancellationToken.None);

        await Assert.ThrowsAsync<BusinessRuleException>(() =>
            f.Service.BLMoiHocVienAsync(
                lt.id,
                new MoiHocVienLoTrinhDto(la),
                CancellationToken.None));

        var moi = await f.Service.BLMoiHocVienAsync(
            lt.id,
            new MoiHocVienLoTrinhDto(hv, ["lich_tap", "bua_an"], "Tham gia nhé"),
            CancellationToken.None);

        Assert.Equal(TrangThaiThanhVien.cho_chap_nhan, moi.trang_thai);

        f.CurrentUser.UserId = hv;
        var loiMois = await f.Service.BLLayLoiMoiLoTrinhAsync(CancellationToken.None);
        Assert.Single(loiMois);

        var chapNhan = await f.Service.BLChapNhanLoiMoiAsync(
            moi.id,
            new PhanHoiLoiMoiLoTrinhDto(["lich_tap"]),
            CancellationToken.None);

        Assert.Equal(TrangThaiThanhVien.tham_gia, chapNhan.trang_thai);
        Assert.Single(chapNhan.pham_vi_chia_se);
        Assert.Equal("lich_tap", chapNhan.pham_vi_chia_se[0]);
    }
}
