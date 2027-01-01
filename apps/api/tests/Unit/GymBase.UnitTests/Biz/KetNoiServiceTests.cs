using GymBase.BLBiz.BLNguoiDung;
using GymBase.Base.Auth;
using GymBase.BLBiz;
using GymBase.Base.Exceptions;
using GymBase.BLBiz.BLKetNoi;
using GymBase.BLBiz.BLLoTrinh;
using GymBase.BLBiz.BLNhanTin;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.Realtime;
using GymBase.ModuleContracts.ThongBao;
using GymBase.TestDoubles;
using Microsoft.Extensions.Logging.Abstractions;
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
        public FakeTaiKhoanHoTen HoTen { get; } = new();
        public KetNoiService Service { get; }

        public GhiNhanCuocGoiChan CuocGoiChan { get; } = new();
        public InMemoryStore<cuoc_tro_chuyen> HoiThoaiStore { get; } = new();
        public InMemoryThanhVienHoiThoaiStore NhomThanhVienStore { get; } = new();
        public InMemoryStore<lo_trinh> LoTrinhStore { get; } = new();
        public FakeRealtimePublisher Realtime { get; } = new();

        public Fixture()
        {
            var hoiThoais = new InMemoryCuocTroChuyenRepository(HoiThoaiStore, NhomThanhVienStore, LoTrinhStore);
            Service = new KetNoiService(
                new InMemoryKetBanRepository(KetBanStore),
                new InMemoryTheoDoiRepository(TheoDoiStore),
                new InMemoryChanTaiKhoanRepository(ChanStore),
                LoTrinhTvRepo,
                hoiThoais,
                new InMemoryHoSoNguoiDungRepository(HoSoStore, ChiSoStore),
                new TenNguoiDungService(new InMemoryHoSoNguoiDungRepository(HoSoStore, ChiSoStore), HoTen),
                ThongBao,
                CuocGoiChan,
                TaoDongLoTrinhTrong(),
                new HoiThoaiDoiService(hoiThoais, Realtime, NullLogger<HoiThoaiDoiService>.Instance),
                new NoOpGiaoDich(),
                CurrentUser,
                Time);
        }

        private DongLoTrinhTrongService TaoDongLoTrinhTrong() =>
            new(
                new InMemoryLoTrinhRepository(LoTrinhStore, new(), new(), new(), new(), new()),
                new LoTrinhThongBaoService(
                    ThongBao,
                    new InMemoryHoSoNguoiDungRepository(HoSoStore, ChiSoStore),
                    HoTen,
                    NullLogger<LoTrinhThongBaoService>.Instance),
                CurrentUser,
                Time);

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
        Assert.Equal("Nguyen A đã gửi lời mời kết bạn cho bạn.", f.ThongBao.Requests[0].NoiDung);
    }

    [Fact]
    public async Task GuiLoiMoi_NguoiGuiChuaLapHoSo_ThongBaoGoiBangHoTenTaiKhoan()
    {
        var f = new Fixture();
        var a = Guid.CreateVersion7();
        f.HoTen.HoTens[a] = "Lê Văn Cường";
        var b = f.SeedHoSo("Tran B");
        f.CurrentUser.UserId = a;

        await f.Service.BLGuiLoiMoiKetBanAsync(b, CancellationToken.None);

        Assert.Equal("Lê Văn Cường đã gửi lời mời kết bạn cho bạn.", Assert.Single(f.ThongBao.Requests).NoiDung);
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
    public async Task ThongBaoKetBan_TroToiTaiKhoanNguoiKia()
    {
        var f = new Fixture();
        var a = f.SeedHoSo("Nguyen A");
        var b = f.SeedHoSo("Tran B");
        f.CurrentUser.UserId = a;
        var gui = await f.Service.BLGuiLoiMoiKetBanAsync(b, CancellationToken.None);
        f.CurrentUser.UserId = b;
        await f.Service.BLChapNhanKetBanAsync(gui.loi_moi_id!.Value, CancellationToken.None);

        Assert.Equal(
            [(b, "loi_moi_ket_ban", "tai_khoan", a), (a, "chap_nhan_ket_ban", "tai_khoan", b)],
            f.ThongBao.Requests.Select(r => (r.TaiKhoanId, r.LoaiThongBao, r.LoaiDoiTuong!, r.DoiTuongId!.Value)));
    }

    [Theory]
    [InlineData(TrangThaiHoiThoai.dang_cho)]
    [InlineData(TrangThaiHoiThoai.tu_choi)]
    public async Task ChapNhanKetBan_MoKhoaTinNhanCho_VaBaoCaHai(TrangThaiHoiThoai trangThai)
    {
        var f = new Fixture();
        var a = f.SeedHoSo("Nguyen A");
        var b = f.SeedHoSo("Tran B");
        var hoiThoai = new cuoc_tro_chuyen
        {
            Id = Guid.CreateVersion7(),
            loai_cuoc_tro_chuyen = LoaiCuocTroChuyen.truc_tiep,
            ma_hoi_thoai_doi = string.Join('|', new[] { a.ToString(), b.ToString() }.Order(StringComparer.Ordinal)),
            trang_thai_hoi_thoai = trangThai,
            nguoi_khoi_tao_id = a,
        };
        f.HoiThoaiStore.TryAdd(hoiThoai);
        f.CurrentUser.UserId = a;
        var gui = await f.Service.BLGuiLoiMoiKetBanAsync(b, CancellationToken.None);

        f.CurrentUser.UserId = b;
        await f.Service.BLChapNhanKetBanAsync(gui.loi_moi_id!.Value, CancellationToken.None);

        var sau = f.HoiThoaiStore.Find(hoiThoai.Id)!;
        Assert.Equal(TrangThaiHoiThoai.da_chap_nhan, sau.trang_thai_hoi_thoai);
        Assert.NotNull(sau.ngay_chap_nhan);
        Assert.Equal(new[] { a, b }.Order(), f.Realtime.DaPhat.Select(p => p.TaiKhoanId).Order());
        Assert.All(f.Realtime.DaPhat, p =>
        {
            Assert.Equal(SuKienRealtime.HoiThoaiThayDoi, p.SuKien);
            Assert.Equal(new HoiThoaiThayDoiSuKien(hoiThoai.Id, "trang_thai"), p.DuLieu);
        });
    }

    [Fact]
    public async Task ChapNhanKetBan_KhongCoTinNhanCho_KhongPhatGi()
    {
        var f = new Fixture();
        var a = f.SeedHoSo("Nguyen A");
        var b = f.SeedHoSo("Tran B");
        f.CurrentUser.UserId = a;
        var gui = await f.Service.BLGuiLoiMoiKetBanAsync(b, CancellationToken.None);
        f.CurrentUser.UserId = b;
        await f.Service.BLChapNhanKetBanAsync(gui.loi_moi_id!.Value, CancellationToken.None);

        Assert.Empty(f.Realtime.DaPhat);
        Assert.Empty(f.HoiThoaiStore.All());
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
        // Người còn lại được báo để số thành viên trên máy họ đúng ngay; người vừa rời thì không.
        Assert.Equal(new[] { pt, khac }.Order(), f.Realtime.DaPhat.Select(p => p.TaiKhoanId).Order());
        Assert.All(f.Realtime.DaPhat, p => Assert.Equal(new HoiThoaiThayDoiSuKien(nhom.Id, "thanh_vien"), p.DuLieu));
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

    [Fact]
    public async Task BiChan_ThiKhongXemDuocSoLieuVaDanhSachCuaNguoiChan()
    {
        var f = new Fixture();
        var ct = CancellationToken.None;
        var a = f.SeedHoSo("A");
        var d = f.SeedHoSo("D");
        f.CurrentUser.UserId = d;
        await f.Service.BLChanTaiKhoanAsync(a, ct);

        foreach (var (nguoiXem, chuHoSo) in new[] { (a, d), (d, a) })
        {
            f.CurrentUser.UserId = nguoiXem;
            foreach (var xem in new Func<Task>[]
            {
                () => f.Service.BLXemTongQuanAsync(chuHoSo, ct),
                () => f.Service.BLLayDanhSachBanBeAsync(chuHoSo, null, null, ct),
                () => f.Service.BLLayDanhSachDangTheoDoiAsync(chuHoSo, null, null, ct),
                () => f.Service.BLLayDanhSachNguoiTheoDoiAsync(chuHoSo, null, null, ct),
            })
            {
                var loi = await Assert.ThrowsAsync<ForbiddenException>(xem);
                Assert.Equal(BizErrorCodes.UserBlocked, loi.Code);
            }

            // Số liệu của chính mình thì vẫn xem được.
            await f.Service.BLXemTongQuanAsync(nguoiXem, ct);
        }
    }

    [Fact]
    public async Task DanhSachBanCuaNguoiKhac_KhongHienNguoiDaChanMinh()
    {
        var f = new Fixture();
        var ct = CancellationToken.None;
        var a = f.SeedHoSo("A");
        var b = f.SeedHoSo("B");
        var p = f.SeedHoSo("P", LoaiNguoiDung.pt);
        f.KetBanStore.TryAdd(new ket_ban
        {
            Id = Guid.CreateVersion7(), nguoi_gui_id = b, nguoi_nhan_id = p, trang_thai = TrangThaiKetBan.da_chap_nhan,
            ngay_gui = f.Time.GetUtcNow().UtcDateTime,
        });
        f.CurrentUser.UserId = a;
        Assert.Single(await f.Service.BLLayDanhSachBanBeAsync(b, null, null, ct));

        f.CurrentUser.UserId = p;
        await f.Service.BLChanTaiKhoanAsync(a, ct);

        f.CurrentUser.UserId = a;
        Assert.Empty(await f.Service.BLLayDanhSachBanBeAsync(b, null, null, ct));
    }
}
