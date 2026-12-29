using GymBase.Base.Auth;
using GymBase.Base.Exceptions;
using GymBase.BLBiz.BLKetNoi;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.ThongBao;
using GymBase.TestDoubles;
using Xunit;

namespace GymBase.UnitTests.Biz;

public sealed class KetNoiServiceTests
{
    private sealed class FakeThongBaoTao : IThongBaoTao
    {
        public List<TaoThongBaoRequest> Requests { get; } = [];

        public Task<Guid> BLTaoAsync(TaoThongBaoRequest request, CancellationToken ct = default)
        {
            Requests.Add(request);
            return Task.FromResult(Guid.CreateVersion7());
        }

        public Task<int> BLHuyChoGuiAsync(IReadOnlyCollection<Guid> taiKhoanIds, string maChongTrung, CancellationToken ct = default) =>
            Task.FromResult(0);

        public Task<int> BLHuyChoGuiTheoDoiTuongAsync(Guid taiKhoanId, string loaiDoiTuong, Guid doiTuongId, CancellationToken ct = default) =>
            Task.FromResult(0);
    }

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

    private sealed class Fixture
    {
        public TestCurrentUser CurrentUser { get; } = new();
        public FixedTimeProvider Time { get; } = new(new DateTimeOffset(2026, 11, 30, 10, 0, 0, TimeSpan.Zero));
        public InMemoryHoSoNguoiDungStore HoSoStore { get; } = new();
        public InMemoryChiSoCoTheStore ChiSoStore { get; } = new();
        public InMemoryStore<ket_ban> KetBanStore { get; } = new();
        public InMemoryTheoDoiStore TheoDoiStore { get; } = new();
        public InMemoryChanTaiKhoanStore ChanStore { get; } = new();
        public InMemoryLoTrinhThanhVienRepository LoTrinhTvRepo { get; } = new();
        public FakeThongBaoTao ThongBao { get; } = new();
        public KetNoiService Service { get; }

        public GhiNhanCuocGoiChan CuocGoiChan { get; } = new();
        public InMemoryStore<cuoc_tro_chuyen> HoiThoaiStore { get; } = new();
        public InMemoryThanhVienHoiThoaiStore NhomThanhVienStore { get; } = new();
        public InMemoryStore<lo_trinh> LoTrinhStore { get; } = new();

        public Fixture()
        {
            Service = new KetNoiService(
                new InMemoryKetBanRepository(KetBanStore),
                new InMemoryTheoDoiRepository(TheoDoiStore),
                new InMemoryChanTaiKhoanRepository(ChanStore),
                LoTrinhTvRepo,
                new InMemoryCuocTroChuyenRepository(HoiThoaiStore, NhomThanhVienStore, LoTrinhStore),
                new InMemoryHoSoNguoiDungRepository(HoSoStore, ChiSoStore),
                ThongBao,
                CuocGoiChan,
                new NoOpGiaoDich(),
                CurrentUser,
                Time);
        }

        public Guid SeedHoSo(
            string tenHienThi,
            LoaiNguoiDung loai = LoaiNguoiDung.hoc_vien,
            string? username = null,
            bool choPhepKetBan = true,
            bool choPhepTheoDoi = true)
        {
            var id = Guid.CreateVersion7();
            HoSoStore.Set(new ho_so_nguoi_dung
            {
                tai_khoan_id = id,
                ten_hien_thi = tenHienThi,
                ten_nguoi_dung = username,
                loai_nguoi_dung = loai,
                cho_phep_ket_ban = choPhepKetBan,
                cho_phep_theo_doi = choPhepTheoDoi,
                ngay_tao = Time.GetUtcNow().UtcDateTime,
            });
            return id;
        }
    }

    [Fact]
    public async Task DanhSachDaChan_ChiGomNguoiMinhChan()
    {
        var f = new Fixture();
        var a = f.SeedHoSo("Nguyen A");
        var b = f.SeedHoSo("Tran B");
        var c = f.SeedHoSo("Le C");
        f.CurrentUser.UserId = c;
        await f.Service.BLChanTaiKhoanAsync(a, CancellationToken.None);
        f.CurrentUser.UserId = a;
        await f.Service.BLChanTaiKhoanAsync(b, CancellationToken.None);

        var ds = await f.Service.BLLayDanhSachDaChanAsync(CancellationToken.None);

        var nguoi = Assert.Single(ds);
        Assert.Equal(b, nguoi.tai_khoan_id);
        Assert.Equal("Tran B", nguoi.ten_hien_thi);
    }

    [Fact]
    public async Task GuiLoiMoi_KhongThayDoiTheoDoi_VaBanThongBao()
    {
        var f = new Fixture();
        var a = f.SeedHoSo("Nguyen A");
        var b = f.SeedHoSo("Tran B");
        f.CurrentUser.UserId = a;

        var trangThai = await f.Service.BLGuiLoiMoiKetBanAsync(b, CancellationToken.None);

        Assert.Equal(TrangThaiKetNoiText.DaGuiLoiMoi, trangThai.trang_thai_ket_ban);
        Assert.NotNull(trangThai.loi_moi_id);
        Assert.False(trangThai.dang_theo_doi);
        Assert.False(f.TheoDoiStore.Exists(a, b));
        Assert.False(f.TheoDoiStore.Exists(b, a));
        Assert.Single(f.ThongBao.Requests);
        Assert.Equal(nameof(LoaiThongBao.loi_moi_ket_ban), f.ThongBao.Requests[0].LoaiThongBao);
    }

    [Fact]
    public async Task ChapNhanKetBan_TuDongTheoDoiHaiChieu()
    {
        var f = new Fixture();
        var a = f.SeedHoSo("Nguyen A");
        var b = f.SeedHoSo("Tran B");

        f.CurrentUser.UserId = a;
        var gui = await f.Service.BLGuiLoiMoiKetBanAsync(b, CancellationToken.None);

        f.CurrentUser.UserId = b;
        var chapNhan = await f.Service.BLChapNhanKetBanAsync(gui.loi_moi_id!.Value, CancellationToken.None);

        Assert.Equal(TrangThaiKetNoiText.BanBe, chapNhan.trang_thai_ket_ban);
        Assert.True(chapNhan.dang_theo_doi);
        Assert.True(chapNhan.duoc_theo_doi);
        Assert.True(f.TheoDoiStore.Exists(a, b));
        Assert.True(f.TheoDoiStore.Exists(b, a));
    }

    [Fact]
    public async Task BoTheoDoiBanBe_VanLaBan_VaCapNhatDanhSachTheoDoi()
    {
        var f = new Fixture();
        var a = f.SeedHoSo("Nguyen A");
        var b = f.SeedHoSo("Tran B");

        f.CurrentUser.UserId = a;
        var gui = await f.Service.BLGuiLoiMoiKetBanAsync(b, CancellationToken.None);
        f.CurrentUser.UserId = b;
        await f.Service.BLChapNhanKetBanAsync(gui.loi_moi_id!.Value, CancellationToken.None);

        f.CurrentUser.UserId = a;
        var sauBoTheoDoi = await f.Service.BLBoTheoDoiAsync(b, CancellationToken.None);

        Assert.Equal(TrangThaiKetNoiText.BanBe, sauBoTheoDoi.trang_thai_ket_ban);
        Assert.False(sauBoTheoDoi.dang_theo_doi);
        Assert.True(sauBoTheoDoi.duoc_theo_doi);

        var banBe = await f.Service.BLLayDanhSachBanBeAsync(null, null, null, CancellationToken.None);
        var dangTheoDoi = await f.Service.BLLayDanhSachDangTheoDoiAsync(null, null, null, CancellationToken.None);
        Assert.Single(banBe);
        Assert.Empty(dangTheoDoi);
    }

    [Fact]
    public async Task HuyKetBan_GiuNguyenTheoDoi_VaHuyLoiMoiLoTrinhCho()
    {
        var f = new Fixture();
        var a = f.SeedHoSo("Nguyen A");
        var b = f.SeedHoSo("Tran B");

        f.CurrentUser.UserId = a;
        var gui = await f.Service.BLGuiLoiMoiKetBanAsync(b, CancellationToken.None);
        f.CurrentUser.UserId = b;
        await f.Service.BLChapNhanKetBanAsync(gui.loi_moi_id!.Value, CancellationToken.None);

        f.CurrentUser.UserId = a;
        var sauHuy = await f.Service.BLHuyKetBanAsync(b, CancellationToken.None);

        Assert.Equal(TrangThaiKetNoiText.ChuaKetBan, sauHuy.trang_thai_ket_ban);
        Assert.True(sauHuy.dang_theo_doi);
        Assert.True(sauHuy.duoc_theo_doi);
        Assert.Equal(1, f.LoTrinhTvRepo.SoLanHuyLoiMoi);
    }

    [Fact]
    public async Task ChanTaiKhoan_HuyKetBan_XoaTheoDoiHaiChieu_VaChamDutLoTrinh()
    {
        var f = new Fixture();
        var a = f.SeedHoSo("Nguyen A");
        var b = f.SeedHoSo("Tran B");

        f.CurrentUser.UserId = a;
        var gui = await f.Service.BLGuiLoiMoiKetBanAsync(b, CancellationToken.None);
        f.CurrentUser.UserId = b;
        await f.Service.BLChapNhanKetBanAsync(gui.loi_moi_id!.Value, CancellationToken.None);

        f.CurrentUser.UserId = a;
        var sauChan = await f.Service.BLChanTaiKhoanAsync(b, CancellationToken.None);

        Assert.Equal(TrangThaiKetNoiText.ChuaKetBan, sauChan.trang_thai_ket_ban);
        Assert.False(sauChan.dang_theo_doi);
        Assert.False(sauChan.duoc_theo_doi);
        Assert.True(sauChan.da_chan);
        Assert.Equal(1, f.LoTrinhTvRepo.SoLanChamDut);
        Assert.Equal([(a, b)], f.CuocGoiChan.DaGoi);

        f.CurrentUser.UserId = b;
        await Assert.ThrowsAsync<ForbiddenException>(() => f.Service.BLGuiLoiMoiKetBanAsync(a, CancellationToken.None));
    }

    [Fact]
    public async Task ChanPt_HocVienRoiNhomChat_VaDuocBaoChoCuocGoiDeDuoiKhoiPhong()
    {
        var f = new Fixture();
        var pt = f.SeedHoSo("HLV", LoaiNguoiDung.pt);
        var hocVien = f.SeedHoSo("Hoc vien");
        var khac = f.SeedHoSo("Hoc vien khac");
        var loTrinh = new lo_trinh { Id = Guid.CreateVersion7(), pt_id = pt, loai_lo_trinh = LoaiLoTrinh.nhom };
        f.LoTrinhStore.TryAdd(loTrinh);
        var nhom = new cuoc_tro_chuyen { Id = Guid.CreateVersion7(), loai_cuoc_tro_chuyen = LoaiCuocTroChuyen.nhom, lo_trinh_id = loTrinh.Id };
        f.HoiThoaiStore.TryAdd(nhom);
        foreach (var id in new[] { pt, hocVien, khac })
        {
            f.NhomThanhVienStore.Add(new thanh_vien_cuoc_tro_chuyen { cuoc_tro_chuyen_id = nhom.Id, tai_khoan_id = id });
        }

        f.CurrentUser.UserId = pt;
        await f.Service.BLChanTaiKhoanAsync(hocVien, CancellationToken.None);

        Assert.Equal([(nhom.Id, hocVien)], f.CuocGoiChan.DaDuoiKhiRoiNhom);
    }

    [Fact]
    public async Task DanhSachKetNoi_LocTheoVaiTroVaTimKiemDung()
    {
        var f = new Fixture();
        var me = f.SeedHoSo("Me");
        var pt = f.SeedHoSo("HLV Minh", LoaiNguoiDung.pt, "hlv.minh");
        var hv = f.SeedHoSo("Hoc Vien Lan", LoaiNguoiDung.hoc_vien, "lan.fit");
        var caHai = f.SeedHoSo("HLV Kiem HV", LoaiNguoiDung.ca_hai, "cahai.fit");

        foreach (var other in new[] { pt, hv, caHai })
        {
            f.CurrentUser.UserId = me;
            var req = await f.Service.BLGuiLoiMoiKetBanAsync(other, CancellationToken.None);
            f.CurrentUser.UserId = other;
            await f.Service.BLChapNhanKetBanAsync(req.loi_moi_id!.Value, CancellationToken.None);
        }

        f.CurrentUser.UserId = me;
        var chiPt = await f.Service.BLLayDanhSachBanBeAsync(null, "pt", null, CancellationToken.None);
        var chiHv = await f.Service.BLLayDanhSachBanBeAsync(null, "hoc_vien", null, CancellationToken.None);
        var timUsername = await f.Service.BLLayDanhSachBanBeAsync(null, null, "lan.fit", CancellationToken.None);

        Assert.Equal(2, chiPt.Count);
        // Người "cả hai" chỉ tính vào PT, khớp số đếm ở màn Danh sách kết nối của mobile (laVaiTroPt trong ket-noi/types.ts).
        Assert.Equal(hv, Assert.Single(chiHv).tai_khoan_id);
        Assert.Single(timUsername);
        Assert.Equal(hv, timUsername[0].tai_khoan_id);
    }
}
