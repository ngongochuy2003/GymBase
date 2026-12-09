using GymBase.Base.Auth;
using GymBase.Base.Exceptions;
using GymBase.BLBiz.BLNhanTin;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.ThongBao;
using GymBase.TestDoubles;
using Xunit;

namespace GymBase.UnitTests.Biz;

public sealed class NhanTinServiceTests
{
    private sealed class TestCurrentUser : ICurrentUser
    {
        public Guid? UserId { get; set; }
        public string? UserName { get; set; }
        public Guid? SessionId { get; set; }
    }

    private sealed class FixedTimeProvider(DateTimeOffset now) : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = now;
        public override DateTimeOffset GetUtcNow() => Now;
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
        public InMemoryStore<cuoc_tro_chuyen> HoiThoaiStore { get; } = new();
        public InMemoryThanhVienHoiThoaiStore ThanhVienStore { get; } = new();
        public InMemoryStore<tin_nhan> TinNhanStore { get; } = new();
        public FakeThongBaoTao ThongBao { get; } = new();
        public InMemoryTinNhanRepository TinNhanRepo { get; }
        public InMemoryCuocTroChuyenRepository HoiThoaiRepo { get; }
        public NhanTinService Service { get; }

        public Fixture()
        {
            HoiThoaiRepo = new InMemoryCuocTroChuyenRepository(HoiThoaiStore, ThanhVienStore);
            TinNhanRepo = new InMemoryTinNhanRepository(TinNhanStore, ThanhVienStore);
            Service = new NhanTinService(
                HoiThoaiRepo,
                TinNhanRepo,
                new InMemoryKetBanRepository(KetBanStore),
                new InMemoryChanTaiKhoanRepository(ChanStore),
                new InMemoryHoSoNguoiDungRepository(HoSoStore, ChiSoStore),
                ThongBao,
                new NoOpGiaoDich(),
                CurrentUser,
                Time,
                new GuiTinNhanValidator());
        }

        public Guid SeedHoSo(string tenHienThi)
        {
            var id = Guid.CreateVersion7();
            HoSoStore.Set(new ho_so_nguoi_dung
            {
                tai_khoan_id = id,
                ten_hien_thi = tenHienThi,
                loai_nguoi_dung = LoaiNguoiDung.hoc_vien,
                ngay_tao = Time.GetUtcNow().UtcDateTime,
            });
            return id;
        }

        public void SeedBanBe(Guid a, Guid b)
        {
            KetBanStore.TryAdd(new ket_ban
            {
                Id = Guid.CreateVersion7(),
                nguoi_gui_id = a,
                nguoi_nhan_id = b,
                trang_thai = TrangThaiKetBan.da_chap_nhan,
                ngay_gui = Time.GetUtcNow().UtcDateTime,
                ngay_phan_hoi = Time.GetUtcNow().UtcDateTime,
            });
        }
    }

    [Fact]
    public async Task NguoiChuaKetBan_ChiDuocGuiMotTinVanBanVaoTinNhanCho()
    {
        var f = new Fixture();
        var a = f.SeedHoSo("Nguyen A");
        var b = f.SeedHoSo("Tran B");
        f.CurrentUser.UserId = a;

        var tin1 = await f.Service.BLGuiTinNhanAsync(
            new GuiTinNhanDto(null, b, Guid.CreateVersion7(), "Chào bạn"),
            CancellationToken.None);

        var hoiThoai = await f.Service.BLXemHoiThoaiAsync(tin1.cuoc_tro_chuyen_id, CancellationToken.None);
        Assert.Equal(TrangThaiHoiThoai.dang_cho, hoiThoai.trang_thai_hoi_thoai);

        await Assert.ThrowsAsync<BusinessRuleException>(() =>
            f.Service.BLGuiTinNhanAsync(
                new GuiTinNhanDto(tin1.cuoc_tro_chuyen_id, null, Guid.CreateVersion7(), "Tin thứ 2"),
                CancellationToken.None));
    }

    [Fact]
    public async Task NguoiChuaKetBan_KhongDuocGuiTepKhiDangCho()
    {
        var f = new Fixture();
        var a = f.SeedHoSo("Nguyen A");
        var b = f.SeedHoSo("Tran B");
        f.CurrentUser.UserId = a;

        await Assert.ThrowsAsync<BusinessRuleException>(() =>
            f.Service.BLGuiTinNhanAsync(
                new GuiTinNhanDto(null, b, Guid.CreateVersion7(), null, Guid.CreateVersion7()),
                CancellationToken.None));
    }

    [Fact]
    public async Task ChapNhanTinNhanCho_ChoPhepNhanTinTrucTiep()
    {
        var f = new Fixture();
        var a = f.SeedHoSo("Nguyen A");
        var b = f.SeedHoSo("Tran B");

        f.CurrentUser.UserId = a;
        var tin1 = await f.Service.BLGuiTinNhanAsync(
            new GuiTinNhanDto(null, b, Guid.CreateVersion7(), "Xin chào"),
            CancellationToken.None);

        f.CurrentUser.UserId = b;
        var daChapNhan = await f.Service.BLChapNhanHoiThoaiAsync(tin1.cuoc_tro_chuyen_id, CancellationToken.None);
        Assert.Equal(TrangThaiHoiThoai.da_chap_nhan, daChapNhan.trang_thai_hoi_thoai);

        f.CurrentUser.UserId = a;
        var tin2 = await f.Service.BLGuiTinNhanAsync(
            new GuiTinNhanDto(tin1.cuoc_tro_chuyen_id, null, Guid.CreateVersion7(), "Cảm ơn bạn", Guid.CreateVersion7()),
            CancellationToken.None);
        Assert.Equal(LoaiTinNhan.hon_hop, tin2.loai_tin_nhan);
    }

    [Fact]
    public async Task NguoiBiChan_KhongDuocLienHe()
    {
        var f = new Fixture();
        var a = f.SeedHoSo("Nguyen A");
        var b = f.SeedHoSo("Tran B");
        f.ChanStore.Add(b, a, f.Time.GetUtcNow().UtcDateTime);

        f.CurrentUser.UserId = a;
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            f.Service.BLGuiTinNhanAsync(
                new GuiTinNhanDto(null, b, Guid.CreateVersion7(), "Alo"),
                CancellationToken.None));
    }

    [Fact]
    public async Task BanBe_NhanTrucTiepKhongQuaTinNhanCho()
    {
        var f = new Fixture();
        var a = f.SeedHoSo("Nguyen A");
        var b = f.SeedHoSo("Tran B");
        f.SeedBanBe(a, b);

        f.CurrentUser.UserId = a;
        var tin1 = await f.Service.BLGuiTinNhanAsync(
            new GuiTinNhanDto(null, b, Guid.CreateVersion7(), "Tin 1"),
            CancellationToken.None);
        var tin2 = await f.Service.BLGuiTinNhanAsync(
            new GuiTinNhanDto(tin1.cuoc_tro_chuyen_id, null, Guid.CreateVersion7(), "Tin 2"),
            CancellationToken.None);

        var hoiThoai = await f.Service.BLXemHoiThoaiAsync(tin1.cuoc_tro_chuyen_id, CancellationToken.None);
        Assert.Equal(TrangThaiHoiThoai.da_chap_nhan, hoiThoai.trang_thai_hoi_thoai);
        Assert.Equal("Tin 2", tin2.noi_dung);
    }

    private static async Task<List<Guid>> TaoHoiThoaiAsync(Fixture f, Guid toi, int soLuong)
    {
        var ids = new List<Guid>();
        for (var i = 0; i < soLuong; i++)
        {
            var khac = f.SeedHoSo($"Ban {i}");
            f.SeedBanBe(toi, khac);
            f.CurrentUser.UserId = khac;
            var tin = await f.Service.BLGuiTinNhanAsync(
                new GuiTinNhanDto(null, toi, Guid.CreateVersion7(), $"Tin {i}"),
                CancellationToken.None);
            ids.Add(tin.cuoc_tro_chuyen_id);
            f.Time.Now = f.Time.Now.AddMinutes(1);
        }

        f.CurrentUser.UserId = toi;
        return ids;
    }

    [Fact]
    public async Task DanhSachHoiThoai_SoTruyVanKhongTangTheoSoHoiThoai()
    {
        var f = new Fixture();
        var toi = f.SeedHoSo("Toi");
        await TaoHoiThoaiAsync(f, toi, 3);
        var truoc = f.TinNhanRepo.SoLanTruyVan + f.HoiThoaiRepo.SoLanTruyVan;
        await f.Service.BLLayDanhSachHoiThoaiAsync(null, 50, null, CancellationToken.None);
        var soTruyVan3 = f.TinNhanRepo.SoLanTruyVan + f.HoiThoaiRepo.SoLanTruyVan - truoc;

        await TaoHoiThoaiAsync(f, toi, 20);
        truoc = f.TinNhanRepo.SoLanTruyVan + f.HoiThoaiRepo.SoLanTruyVan;
        var ds = await f.Service.BLLayDanhSachHoiThoaiAsync(null, 50, null, CancellationToken.None);
        var soTruyVan23 = f.TinNhanRepo.SoLanTruyVan + f.HoiThoaiRepo.SoLanTruyVan - truoc;

        Assert.Equal(23, ds.Count);
        Assert.Equal(soTruyVan3, soTruyVan23);
        Assert.All(ds, d => Assert.Equal(1, d.so_chua_doc));
        Assert.Equal("Tin 19", ds[0].tin_nhan_cuoi);
    }

    [Fact]
    public async Task DanhSachHoiThoai_PhanTrangTheoNgayCapNhat()
    {
        var f = new Fixture();
        var toi = f.SeedHoSo("Toi");
        await TaoHoiThoaiAsync(f, toi, 5);

        var trang1 = await f.Service.BLLayDanhSachHoiThoaiAsync(null, 2, null, CancellationToken.None);
        var trang2 = await f.Service.BLLayDanhSachHoiThoaiAsync(null, 2, trang1[^1].ngay_cap_nhat, CancellationToken.None);
        var trang3 = await f.Service.BLLayDanhSachHoiThoaiAsync(null, 2, trang2[^1].ngay_cap_nhat, CancellationToken.None);

        Assert.Equal([2, 2, 1], [trang1.Count, trang2.Count, trang3.Count]);
        Assert.Equal(5, trang1.Concat(trang2).Concat(trang3).Select(d => d.id).Distinct().Count());
    }
}
