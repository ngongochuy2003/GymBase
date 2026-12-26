using GymBase.Base.Auth;
using GymBase.Base.Exceptions;
using GymBase.BLBiz.BLHoSo;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.DanhMuc;
using GymBase.ModuleContracts.TepTin;
using GymBase.TestDoubles;
using Xunit;

namespace GymBase.UnitTests.Biz;

public sealed class HoSoCongKhaiServiceTests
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

    private sealed class FakeDanhMucTraCuu : IDanhMucTraCuu
    {
        public Task<bool> BLKiemTraDangDungAsync(string maDanhMuc, string ma, CancellationToken ct = default) =>
            Task.FromResult(true);

        public Task<Guid?> BLTimIdDangDungAsync(string maDanhMuc, string ma, CancellationToken ct = default) =>
            Task.FromResult<Guid?>(Guid.CreateVersion7());

        public Task<string?> BLTimMaTheoIdAsync(Guid id, CancellationToken ct = default) =>
            Task.FromResult<string?>("ma_test");

        public Task<IReadOnlyList<Guid>> BLLayIdVaConDangDungAsync(
            string maDanhMuc,
            string ma,
            CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<Guid>>([]);

        public Task<string?> BLTimTenDayDuTheoIdAsync(Guid id, CancellationToken ct = default) =>
            Task.FromResult<string?>("Hà Nội");

        public Task<IReadOnlyDictionary<Guid, string>> BLLayTenDayDuAsync(
            IReadOnlyCollection<Guid> ids, CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyDictionary<Guid, string>>(ids.ToDictionary(id => id, _ => "Hà Nội"));

        public Task<IReadOnlyDictionary<string, string>> BLLayTenTheoMaAsync(string maDanhMuc, CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyDictionary<string, string>>(new Dictionary<string, string>());
    }

    private sealed class FakeHoTenProvider : ITaiKhoanHoTenProvider
    {
        public Task<string?> BLDocHoTenAsync(Guid taiKhoanId, CancellationToken ct = default) =>
            Task.FromResult<string?>("Test User");
    }

    private sealed class FakeChungChiLienKet : IChungChiPtLienKet
    {
        public Task<ChungChiPtDto?> BLDatChungChiAsync(Guid taiKhoanId, Guid? fileId, CancellationToken ct = default) =>
            Task.FromResult<ChungChiPtDto?>(null);

        public Task<ChungChiPtDto?> BLLayChungChiAsync(Guid taiKhoanId, CancellationToken ct = default) =>
            Task.FromResult<ChungChiPtDto?>(null);
    }

    private sealed class FakeAnhDaiDienLienKet : IAnhDaiDienLienKet
    {
        public Task BLGanAnhDaiDienAsync(Guid taiKhoanId, Guid fileId, CancellationToken ct = default) =>
            Task.CompletedTask;

        public Task BLGoAnhCuAsync(Guid taiKhoanId, Guid fileIdGiuLai, CancellationToken ct = default) =>
            Task.CompletedTask;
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
        public HoSoService Service { get; }

        public Fixture()
        {
            Service = new HoSoService(
                new InMemoryHoSoNguoiDungRepository(HoSoStore, ChiSoStore),
                new InMemoryChiSoCoTheRepository(ChiSoStore),
                new InMemoryKetBanRepository(KetBanStore),
                new InMemoryTheoDoiRepository(TheoDoiStore),
                new InMemoryChanTaiKhoanRepository(ChanStore),
                new FakeDanhMucTraCuu(),
                new FakeHoTenProvider(),
                CurrentUser,
                Time,
                new HoSoLuuValidator(Time),
                new FakeChungChiLienKet(),
                new FakeAnhDaiDienLienKet());
        }
    }

    [Fact]
    public async Task XemHoSoCongKhai_AnChiSoKhiKhongCongKhai_VaCaHaiDungViewPt()
    {
        var f = new Fixture();
        var viewerId = Guid.CreateVersion7();
        var targetId = Guid.CreateVersion7();

        f.HoSoStore.Set(new ho_so_nguoi_dung
        {
            tai_khoan_id = targetId,
            loai_nguoi_dung = LoaiNguoiDung.ca_hai,
            ten_hien_thi = "HLV Ca Hai",
            cong_khai_chi_so = false,
            ngay_tao = f.Time.GetUtcNow().UtcDateTime,
        });
        f.HoSoStore.SetPt(new ho_so_pt
        {
            ho_so_id = targetId,
            chuyen_mon = ["tang_co"],
            so_nam_kinh_nghiem = 4,
            hinh_thuc_huan_luyen = HinhThucHuanLuyen.ca_hai,
            trang_thai_xac_minh = TrangThaiXacMinh.da_xac_minh,
            ngay_tao = f.Time.GetUtcNow().UtcDateTime,
        });
        f.ChiSoStore.Add(new chi_so_co_the
        {
            hoc_vien_id = targetId,
            nguoi_nhap_id = targetId,
            ngay_do = DateTime.UtcNow.Date,
            chieu_cao_cm = 175,
            can_nang_kg = 72,
            ngay_tao = f.Time.GetUtcNow().UtcDateTime,
        });

        f.CurrentUser.UserId = viewerId;
        var congKhai = await f.Service.BLXemHoSoCongKhaiAsync(targetId, CancellationToken.None);

        Assert.False(congKhai.la_chinh_chu);
        Assert.Equal("pt", congKhai.view_hien_thi);
        Assert.Null(congKhai.chi_so_co_the);

        f.CurrentUser.UserId = targetId;
        var tuXem = await f.Service.BLXemHoSoCongKhaiAsync(targetId, CancellationToken.None);

        Assert.True(tuXem.la_chinh_chu);
        Assert.NotNull(tuXem.chi_so_co_the);
    }

    [Fact]
    public async Task LuuHoSo_TrungUsername_NemConflictException()
    {
        var f = new Fixture();
        var userA = Guid.CreateVersion7();
        var userB = Guid.CreateVersion7();

        f.HoSoStore.Set(new ho_so_nguoi_dung
        {
            tai_khoan_id = userA,
            loai_nguoi_dung = LoaiNguoiDung.hoc_vien,
            ten_hien_thi = "User A",
            ten_nguoi_dung = "minhkhoi.fit",
            ngay_tao = f.Time.GetUtcNow().UtcDateTime,
        });

        f.CurrentUser.UserId = userB;
        var dto = new HoSoLuuDto
        {
            loai_nguoi_dung = "hoc_vien",
            ten_hien_thi = "User B",
            ten_nguoi_dung = "minhkhoi.fit",
            muc_tieu_tap_luyen = "tang_co",
            trinh_do_tap = "moi_bat_dau",
            chieu_cao_cm = 170,
            can_nang_kg = 65,
        };

        await Assert.ThrowsAsync<ConflictException>(() => f.Service.BLLuuHoSoAsync(dto, CancellationToken.None));
    }
}
