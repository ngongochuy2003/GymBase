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
                new FakeAnhDaiDienLienKet(),
                new NoOpGiaoDich());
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

    private static HoSoLuuDto PtDto(string? lienKet = null, string? gioiThieu = null, params ChungChiThanhTichItem[] chungChi) => new()
    {
        loai_nguoi_dung = "pt",
        chuyen_mon = ["tang_co"],
        so_nam_kinh_nghiem = 3,
        lien_ket = lienKet,
        gioi_thieu = gioiThieu,
        chung_chi_thanh_tich = [.. chungChi],
    };

    private static Fixture CoHoSoPt(string? lienKet = null, string? gioiThieu = null)
    {
        var f = new Fixture();
        var id = Guid.CreateVersion7();
        f.CurrentUser.UserId = id;
        f.HoSoStore.Set(new ho_so_nguoi_dung
        {
            tai_khoan_id = id, loai_nguoi_dung = LoaiNguoiDung.pt, ten_hien_thi = "HLV", lien_ket = lienKet, gioi_thieu = gioiThieu,
        });
        return f;
    }

    [Theory]
    [InlineData("")]
    [InlineData("https://gymbase.vn")]
    [InlineData("http://gymbase.vn/pt?id=1")]
    [InlineData("gymbase.vn")]
    [InlineData("{\"instagram\":\"abc\",\"tiktok\":\"\",\"website\":\"\"}")]
    [InlineData("{\"instagram\":\"\",\"tiktok\":\"\",\"website\":\"https://gymbase.vn\"}")]
    public async Task LuuHoSo_WebsiteHopLeHoacRong_LuuDuoc(string lienKet)
    {
        var f = CoHoSoPt();

        var hoSo = await f.Service.BLLuuHoSoAsync(PtDto(lienKet), CancellationToken.None);

        Assert.Equal(lienKet.Length == 0 ? null : lienKet, hoSo.lien_ket);
    }

    [Theory]
    [InlineData("abc")]
    [InlineData("ftp://gymbase.vn")]
    [InlineData("javascript:alert(1)")]
    [InlineData("{\"website\":\"không phải web\"}")]
    [InlineData("{\"website\":5}")]
    [InlineData("{hỏng")]
    public async Task LuuHoSo_WebsiteSai_BaoLoiDungTruong(string lienKet)
    {
        var f = CoHoSoPt("cũng sai");

        var loi = await Assert.ThrowsAsync<ValidationFailedException>(
            () => f.Service.BLLuuHoSoAsync(PtDto(lienKet), CancellationToken.None));

        Assert.Equal(["lien_ket"], loi.Errors!.Keys);
    }

    [Theory]
    [InlineData("abc", "abc")]
    [InlineData("abc", "{\"instagram\":\"moi\",\"tiktok\":\"\",\"website\":\"abc\"}")]
    public async Task LuuHoSo_WebsiteCuChuaDungNhungKhongDoi_VanLuuDuoc(string dangLuu, string guiLen)
    {
        var f = CoHoSoPt(dangLuu);

        Assert.Equal(guiLen, (await f.Service.BLLuuHoSoAsync(PtDto(guiLen), CancellationToken.None)).lien_ket);
    }

    [Theory]
    [InlineData(null, true)]
    [InlineData("", true)]
    [InlineData("1950", true)]
    [InlineData("2026", true)]
    [InlineData("1949", false)]
    [InlineData("2027", false)]
    [InlineData("20x5", false)]
    public async Task LuuHoSo_NamChungChi_TrongKhoangChoPhep(string? nam, bool hopLe)
    {
        var f = CoHoSoPt();
        var dto = PtDto(chungChi: new ChungChiThanhTichItem("1", "NASM", "NASM", nam, Guid.CreateVersion7()));

        if (hopLe)
        {
            await f.Service.BLLuuHoSoAsync(dto, CancellationToken.None);
            return;
        }

        var loi = await Assert.ThrowsAsync<ValidationFailedException>(() => f.Service.BLLuuHoSoAsync(dto, CancellationToken.None));
        Assert.Equal(["chung_chi_thanh_tich"], loi.Errors!.Keys);
    }

    [Fact]
    public async Task LuuHoSo_NamChungChiCuChuaDungNhungKhongDoi_VanLuuDuoc()
    {
        var f = CoHoSoPt();
        var tepId = Guid.CreateVersion7();
        f.HoSoStore.SetChungChi(
            f.CurrentUser.UserId!.Value,
            new chung_chi_pt { ho_so_id = f.CurrentUser.UserId!.Value, tep_tin_id = tepId, ten = "NASM", nam_cap = 20 });

        await f.Service.BLLuuHoSoAsync(
            PtDto(chungChi: new ChungChiThanhTichItem("1", "NASM", "NASM", "20", tepId)), CancellationToken.None);
    }

    [Fact]
    public async Task LuuHoSo_DoiVaiTroKhongGuiGioiThieu_GiuNoiDungDangCo()
    {
        var f = CoHoSoPt(gioiThieu: "HLV 4 năm.");
        HoSoLuuDto HocVien(string? gioiThieu) => new()
        {
            loai_nguoi_dung = "hoc_vien",
            muc_tieu_tap_luyen = "tang_co",
            trinh_do_tap = "moi_bat_dau",
            chieu_cao_cm = 170,
            can_nang_kg = 65,
            gioi_thieu = gioiThieu,
        };

        Assert.Equal("HLV 4 năm.", (await f.Service.BLLuuHoSoAsync(HocVien(null), CancellationToken.None)).gioi_thieu);
        Assert.Equal("Tập cho khỏe", (await f.Service.BLLuuHoSoAsync(HocVien("Tập cho khỏe"), CancellationToken.None)).gioi_thieu);
        // Không đổi vai trò mà bỏ trống là người dùng xóa.
        Assert.Null((await f.Service.BLLuuHoSoAsync(HocVien(null), CancellationToken.None)).gioi_thieu);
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

    [Theory]
    [InlineData("{\"facebook\":\"javascript:alert(1)\"}")]
    [InlineData("{\"instagram\":5}")]
    [InlineData("[1]")]
    public async Task LuuHoSo_LienKetLa_BaoLoiDungTruong(string lienKet)
    {
        var loi = await Assert.ThrowsAsync<ValidationFailedException>(
            () => CoHoSoPt().Service.BLLuuHoSoAsync(PtDto(lienKet), CancellationToken.None));

        Assert.Equal(["lien_ket"], loi.Errors!.Keys);
    }

    [Fact]
    public async Task LuuHoSo_LienKetQuaDai_BaoLoi()
    {
        var dai = new string('a', 5000);
        foreach (var lienKet in new[] { $"{{\"instagram\":\"{dai}\"}}", $"https://gymbase.vn/{dai}" })
        {
            var loi = await Assert.ThrowsAsync<ValidationFailedException>(
                () => CoHoSoPt().Service.BLLuuHoSoAsync(PtDto(lienKet), CancellationToken.None));

            Assert.Equal(["lien_ket"], loi.Errors!.Keys);
        }
    }

    private static HoSoLuuDto TenDto(string? tenHienThi = null, string? tenNguoiDung = null) => new()
    {
        loai_nguoi_dung = "pt", chuyen_mon = ["tang_co"], so_nam_kinh_nghiem = 3,
        ten_hien_thi = tenHienThi, ten_nguoi_dung = tenNguoiDung,
    };

    [Theory]
    [InlineData("\u200B\u200B", null, "ten_hien_thi")]
    [InlineData("\u0000", null, "ten_hien_thi")]
    [InlineData(null, "...", "ten_nguoi_dung")]
    [InlineData(null, "___", "ten_nguoi_dung")]
    public async Task LuuHoSo_TenVoNghia_BaoLoiDungTruong(string? tenHienThi, string? tenNguoiDung, string truong)
    {
        var loi = await Assert.ThrowsAsync<ValidationFailedException>(
            () => CoHoSoPt().Service.BLLuuHoSoAsync(TenDto(tenHienThi, tenNguoiDung), CancellationToken.None));

        Assert.Equal([truong], loi.Errors!.Keys);
    }

    [Fact]
    public async Task LuuHoSo_TenVoNghiaCuNhungKhongDoi_VanLuuDuoc()
    {
        var f = CoHoSoPt();
        var hoSo = f.HoSoStore.Find(f.CurrentUser.UserId!.Value)!;
        (hoSo.ten_hien_thi, hoSo.ten_nguoi_dung) = ("\u200B", "___");
        f.HoSoStore.Set(hoSo);

        await f.Service.BLLuuHoSoAsync(TenDto("\u200B", "___"), CancellationToken.None);
    }

    [Theory]
    [InlineData("Minh\r\n Khôi", "Minh Khôi")]
    [InlineData("Minh\u0000Khôi", "Minh Khôi")]
    [InlineData(" Khôi 💪🏽 ", "Khôi 💪🏽")]
    public async Task LuuHoSo_TenHienThi_LuuThanhMotDong(string gui, string luu) =>
        Assert.Equal(luu, (await CoHoSoPt().Service.BLLuuHoSoAsync(TenDto(gui), CancellationToken.None)).ten_hien_thi);
}
