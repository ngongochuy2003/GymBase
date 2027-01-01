using GymBase.BLBiz.BLNguoiDung;
using GymBase.Base.Auth;
using GymBase.Base.Crud;
using GymBase.Base.Exceptions;
using GymBase.BLBiz;
using GymBase.BLBiz.BLNhanTin;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.Realtime;
using GymBase.ModuleContracts.TepTin;
using GymBase.ModuleContracts.ThongBao;
using GymBase.TestDoubles;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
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
        public List<(Guid TaiKhoanId, string Ma)> DaHuy { get; } = [];
        public bool NemLoi { get; set; }
        public int LanGoiHuy { get; private set; }

        public Task<int> BLHuyChoGuiAsync(IReadOnlyCollection<Guid> taiKhoanIds, string maChongTrung, CancellationToken ct = default)
        {
            LanGoiHuy++;
            DaHuy.AddRange(taiKhoanIds.Select(id => (id, maChongTrung)));
            return Task.FromResult(taiKhoanIds.Count);
        }

        public Task<int> BLHuyChoGuiTheoDoiTuongAsync(Guid taiKhoanId, string loaiDoiTuong, Guid doiTuongId, CancellationToken ct = default) =>
            Task.FromResult(0);

        public Task<Guid> BLTaoAsync(TaoThongBaoRequest request, CancellationToken ct = default)
        {
            if (NemLoi)
            {
                throw new InvalidOperationException("Không tạo được thông báo.");
            }

            Requests.Add(request);
            return Task.FromResult(Guid.CreateVersion7());
        }
    }

    /// <summary>
    /// Giả lập transaction MySQL: chạy lần lượt như khóa dòng SELECT ... FOR UPDATE, và khi hành động ném lỗi
    /// thì khôi phục các bảng đã chụp (rollback), như DB thật.
    /// </summary>
    private sealed class TuanTuGiaoDich(Func<Action> chup) : IGiaoDich
    {
        private readonly SemaphoreSlim _khoa = new(1, 1);

        public Task ExecuteAsync(Func<CancellationToken, Task> hanhDong, CancellationToken cancellationToken = default) =>
            ExecuteAsync(async ct => { await hanhDong(ct); return true; }, cancellationToken);

        public Task<T> ExecuteKhoaTaiKhoanAsync<T>(
            IReadOnlyCollection<Guid> taiKhoanIds,
            Func<CancellationToken, Task<T>> hanhDong,
            CancellationToken cancellationToken = default) =>
            ExecuteAsync(hanhDong, cancellationToken);

        public async Task<T> ExecuteAsync<T>(Func<CancellationToken, Task<T>> hanhDong, CancellationToken cancellationToken = default)
        {
            await _khoa.WaitAsync(cancellationToken);
            var khoiPhuc = chup();
            try
            {
                await Task.Yield();
                return await hanhDong(cancellationToken);
            }
            catch
            {
                khoiPhuc();
                throw;
            }
            finally
            {
                _khoa.Release();
            }
        }
    }

    /// <summary>Bộ phát giả có thể bật chế độ ném lỗi để thử lỗi phát chỉ ghi log.</summary>
    private sealed class BoPhatCoTheLoi(FakeRealtimePublisher goc) : IRealtimePublisher
    {
        public bool NemLoi { get; set; }

        public Task PhatAsync(Guid taiKhoanId, string suKien, object duLieu, CancellationToken ct = default) =>
            NemLoi ? throw new InvalidOperationException("Hub không phát được.") : goc.PhatAsync(taiKhoanId, suKien, duLieu, ct);
    }

    private sealed class Fixture
    {
        public FakeRealtimePublisher Realtime { get; } = new();
        public BoPhatCoTheLoi BoPhat { get; }
        public TestCurrentUser CurrentUser { get; } = new();
        public FixedTimeProvider Time { get; } = new(new DateTimeOffset(2026, 11, 30, 10, 0, 0, TimeSpan.Zero));
        public InMemoryHoSoNguoiDungStore HoSoStore { get; } = new();
        public FakeTaiKhoanHoTen HoTen { get; } = new();
        public InMemoryChiSoCoTheStore ChiSoStore { get; } = new();
        public InMemoryStore<ket_ban> KetBanStore { get; } = new();
        public InMemoryChanTaiKhoanStore ChanStore { get; } = new();
        public InMemoryStore<cuoc_tro_chuyen> HoiThoaiStore { get; } = new();
        public InMemoryThanhVienHoiThoaiStore ThanhVienStore { get; } = new();
        public InMemoryStore<tin_nhan> TinNhanStore { get; } = new();
        public InMemoryStore<lo_trinh> LoTrinhStore { get; } = new();
        public FakeThongBaoTao ThongBao { get; } = new();
        public FakeFileLienKet FileLienKet { get; } = new();
        public InMemoryTinNhanRepository TinNhanRepo { get; }
        public InMemoryCuocTroChuyenRepository HoiThoaiRepo { get; }
        public NhanTinService Service { get; }

        public Fixture(bool giaLapGiaoDichThat = false, int gioiHanTin = 1000)
        {
            BoPhat = new BoPhatCoTheLoi(Realtime);
            HoiThoaiRepo = new InMemoryCuocTroChuyenRepository(HoiThoaiStore, ThanhVienStore);
            TinNhanRepo = new InMemoryTinNhanRepository(TinNhanStore, ThanhVienStore);
            Service = new NhanTinService(
                HoiThoaiRepo,
                TinNhanRepo,
                new InMemoryKetBanRepository(KetBanStore),
                new InMemoryChanTaiKhoanRepository(ChanStore),
                new InMemoryHoSoNguoiDungRepository(HoSoStore, ChiSoStore),
                new TenNguoiDungService(new InMemoryHoSoNguoiDungRepository(HoSoStore, ChiSoStore), HoTen),
                new InMemoryLoTrinhRepository(
                    LoTrinhStore, new InMemoryStore<lich_nhiem_vu>(), new InMemoryStore<lo_trinh_thanh_vien>(),
                    new InMemoryStore<nhat_ky_hoat_dong>(), new InMemoryStore<lo_trinh_nhap>(), new GiaLapSuCo()),
                ThongBao,
                FileLienKet,
                BoPhat,
                giaLapGiaoDichThat
                    ? new TuanTuGiaoDich(() =>
                    {
                        var khoiPhucHoiThoai = HoiThoaiStore.Chup();
                        var khoiPhucTin = TinNhanStore.Chup();
                        return () => { khoiPhucHoiThoai(); khoiPhucTin(); };
                    })
                    : new NoOpGiaoDich(),
                CurrentUser,
                Time,
                new GuiTinNhanValidator(),
                new ThaCamXucValidator(),
                Options.Create(new NhanTinOptions { GioiHanTinMoiCuaSo = gioiHanTin, CuaSoGiay = 60 }),
                NullLogger<NhanTinService>.Instance);
        }

        /// <summary>Dựng một Nhóm chat đang chạy của lộ trình, gồm các thành viên đã cho (mỗi người một hồ sơ).</summary>
        public (cuoc_tro_chuyen Nhom, lo_trinh LoTrinh, Guid[] ThanhVien) SeedNhom(int soNguoi, TrangThaiLoTrinh trangThai = TrangThaiLoTrinh.dang_hoat_dong)
        {
            var nguoi = Enumerable.Range(0, soNguoi).Select(i => SeedHoSo($"Thanh vien {i}")).ToArray();
            var loTrinh = new lo_trinh { Id = Guid.CreateVersion7(), pt_id = nguoi[0], nguoi_tao_id = nguoi[0], loai_lo_trinh = LoaiLoTrinh.nhom, ten_lo_trinh = "Nhóm A", trang_thai = trangThai };
            LoTrinhStore.TryAdd(loTrinh);
            var nhom = new cuoc_tro_chuyen
            {
                Id = Guid.CreateVersion7(),
                loai_cuoc_tro_chuyen = LoaiCuocTroChuyen.nhom,
                // Tên lúc tạo nhóm; lộ trình đã đổi tên từ đó, mọi chỗ phải theo tên lộ trình.
                ten_nhom = "Tên cũ",
                lo_trinh_id = loTrinh.Id,
                trang_thai_hoi_thoai = TrangThaiHoiThoai.da_chap_nhan,
                nguoi_khoi_tao_id = nguoi[0],
            };
            HoiThoaiStore.TryAdd(nhom);
            foreach (var id in nguoi)
            {
                ThanhVienStore.Add(new thanh_vien_cuoc_tro_chuyen { cuoc_tro_chuyen_id = nhom.Id, tai_khoan_id = id, ngay_tham_gia = Time.GetUtcNow().UtcDateTime });
            }

            return (nhom, loTrinh, nguoi);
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

        /// <summary>Dựng hai người dùng A và B, tùy chọn đã là bạn bè.</summary>
        public (Guid A, Guid B) SeedHaiNguoi(bool banBe = false)
        {
            var a = SeedHoSo("Nguyen A");
            var b = SeedHoSo("Tran B");
            if (banBe)
            {
                SeedBanBe(a, b);
            }

            return (a, b);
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
    public async Task NhomChatCuaLoTrinh_ThanhVienLayDuocNhom()
    {
        var f = new Fixture();
        var (nhom, loTrinh, nguoi) = f.SeedNhom(3);
        f.CurrentUser.UserId = nguoi[1];

        var hoiThoai = await f.Service.BLXemNhomChatCuaLoTrinhAsync(loTrinh.Id, CancellationToken.None);

        Assert.Equal(nhom.Id, hoiThoai.id);
        Assert.Equal(loTrinh.Id, hoiThoai.lo_trinh_id);
    }

    [Fact]
    public async Task NhomChatCuaLoTrinh_NguoiNgoaiBiTuChoi_LoTrinhKhongCoNhomThiKhongTimThay()
    {
        var f = new Fixture();
        var (_, loTrinh, _) = f.SeedNhom(2);
        f.CurrentUser.UserId = f.SeedHoSo("Người ngoài");

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            f.Service.BLXemNhomChatCuaLoTrinhAsync(loTrinh.Id, CancellationToken.None));
        await Assert.ThrowsAsync<NotFoundException>(() =>
            f.Service.BLXemNhomChatCuaLoTrinhAsync(Guid.CreateVersion7(), CancellationToken.None));
    }

    [Fact]
    public async Task NguoiChuaKetBan_ChiDuocGuiMotTinVanBanVaoTinNhanCho()
    {
        var f = new Fixture();
        var (a, b) = f.SeedHaiNguoi();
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
        var (a, b) = f.SeedHaiNguoi();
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
        var (a, b) = f.SeedHaiNguoi();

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
    public async Task TuChoi_NguoiGuiKhongNhanThemDuocTruKhiKetBan()
    {
        var f = new Fixture();
        var (a, b) = f.SeedHaiNguoi();
        f.CurrentUser.UserId = a;
        var tin1 = await f.Service.BLGuiTinNhanAsync(
            new GuiTinNhanDto(null, b, Guid.CreateVersion7(), "Xin chào"), CancellationToken.None);

        f.CurrentUser.UserId = b;
        await f.Service.BLTuChoiHoiThoaiAsync(tin1.cuoc_tro_chuyen_id, CancellationToken.None);

        f.CurrentUser.UserId = a;
        var loi = await Assert.ThrowsAsync<BusinessRuleException>(() =>
            f.Service.BLGuiTinNhanAsync(
                new GuiTinNhanDto(tin1.cuoc_tro_chuyen_id, null, Guid.CreateVersion7(), "Thêm"), CancellationToken.None));
        Assert.Equal(BizErrorCodes.MessageRequestInvalidState, loi.Code);

        f.SeedBanBe(a, b);
        var tin2 = await f.Service.BLGuiTinNhanAsync(
            new GuiTinNhanDto(tin1.cuoc_tro_chuyen_id, null, Guid.CreateVersion7(), "Kết bạn rồi"), CancellationToken.None);
        Assert.Equal(tin1.cuoc_tro_chuyen_id, tin2.cuoc_tro_chuyen_id);
    }

    [Fact]
    public async Task Chan_CaHaiKhongNhanDuocNhungTinCuVanCon()
    {
        var f = new Fixture();
        var (a, b) = f.SeedHaiNguoi(banBe: true);
        f.CurrentUser.UserId = a;
        var tin1 = await f.Service.BLGuiTinNhanAsync(
            new GuiTinNhanDto(null, b, Guid.CreateVersion7(), "Tin cũ"), CancellationToken.None);

        f.ChanStore.Add(b, a, f.Time.GetUtcNow().UtcDateTime);

        foreach (var nguoi in new[] { a, b })
        {
            f.CurrentUser.UserId = nguoi;
            await Assert.ThrowsAsync<ForbiddenException>(() =>
                f.Service.BLGuiTinNhanAsync(
                    new GuiTinNhanDto(tin1.cuoc_tro_chuyen_id, null, Guid.CreateVersion7(), "Alo"), CancellationToken.None));
            var tins = await f.Service.BLLayTinNhanAsync(tin1.cuoc_tro_chuyen_id, 30, null, CancellationToken.None);
            Assert.Single(tins);
        }
    }

    [Fact]
    public async Task HuyKetBanSauKhiChapNhan_VanNhanDuoc()
    {
        var f = new Fixture();
        var (a, b) = f.SeedHaiNguoi(banBe: true);
        f.CurrentUser.UserId = a;
        var tin1 = await f.Service.BLGuiTinNhanAsync(
            new GuiTinNhanDto(null, b, Guid.CreateVersion7(), "Xin chào"), CancellationToken.None);
        Assert.Equal(
            TrangThaiHoiThoai.da_chap_nhan,
            (await f.Service.BLXemHoiThoaiAsync(tin1.cuoc_tro_chuyen_id, CancellationToken.None)).trang_thai_hoi_thoai);

        // Hủy kết bạn thật: xóa mọi dòng ket_ban giữa hai người, rồi gửi tiếp vào hội thoại đã chấp nhận.
        foreach (var kb in f.KetBanStore.All())
        {
            f.KetBanStore.TryRemove(kb.Id);
        }

        Assert.Empty(f.KetBanStore.All());
        f.CurrentUser.UserId = a;
        var tin2 = await f.Service.BLGuiTinNhanAsync(
            new GuiTinNhanDto(tin1.cuoc_tro_chuyen_id, null, Guid.CreateVersion7(), "Vẫn nhắn được"), CancellationToken.None);
        Assert.Equal(2, tin2.thu_tu);
    }

    [Fact]
    public async Task TinNhanCho_DongThoiMaKhacNhau_ChiMotTinQua()
    {
        var f = new Fixture(giaLapGiaoDichThat: true);
        var (a, b) = f.SeedHaiNguoi();
        f.CurrentUser.UserId = a;
        // Hội thoại chờ đã có nhưng chưa có tin nào, nên cả hai request đều qua bước kiểm tra ngoài giao dịch.
        var hoiThoai = await f.Service.BLMoHoiThoaiVoiNguoiAsync(b, CancellationToken.None);

        var ketQua = await Task.WhenAll(Enumerable.Range(0, 8).Select(async _ =>
        {
            try
            {
                await GuiAsync(f, hoiThoai.id, "Chào");
                return null;
            }
            catch (BusinessRuleException ex)
            {
                return ex;
            }
        }));

        Assert.Equal(1, ketQua.Count(e => e is null));
        var loi = ketQua.OfType<BusinessRuleException>().ToList();
        Assert.Equal(7, loi.Count);
        Assert.All(loi, e => Assert.Equal(BizErrorCodes.MessageRequestLimitReached, e.Code));
        Assert.Single(f.TinNhanStore.All());
        Assert.Equal(1, (await f.Service.BLXemHoiThoaiAsync(hoiThoai.id, CancellationToken.None)).thu_tu_cuoi);
    }

    [Fact]
    public async Task GuiQuaNhanh_BiTuChoiRoiGuiDuocLaiKhiHetCuaSo()
    {
        var f = new Fixture(gioiHanTin: 3);
        var (a, b) = f.SeedHaiNguoi(banBe: true);
        f.CurrentUser.UserId = a;
        var hoiThoai = await f.Service.BLMoHoiThoaiVoiNguoiAsync(b, CancellationToken.None);
        for (var i = 0; i < 3; i++)
        {
            await GuiAsync(f, hoiThoai.id, "Tin " + i);
        }

        var loi = await Assert.ThrowsAsync<TooManyRequestsException>(() => GuiAsync(f, hoiThoai.id, "Tin thừa"));
        Assert.Equal(BizErrorCodes.MessageRateLimited, loi.Code);
        Assert.Equal(60, loi.RetryAfterSeconds);
        Assert.Equal(3, f.TinNhanStore.All().Count());

        // Người khác không bị ảnh hưởng.
        f.CurrentUser.UserId = b;
        await GuiAsync(f, hoiThoai.id, "B trả lời");

        f.Time.Now = f.Time.Now.AddSeconds(61);
        f.CurrentUser.UserId = a;
        await GuiAsync(f, hoiThoai.id, "Sau khi hết cửa sổ");
    }

    [Fact]
    public async Task GuiLaiCungMaClient_KhongBiTinhVaoGioiHan()
    {
        var f = new Fixture(gioiHanTin: 3);
        var (a, b) = f.SeedHaiNguoi(banBe: true);
        f.CurrentUser.UserId = a;
        var ma = Guid.CreateVersion7();
        var dto = new GuiTinNhanDto(null, b, ma, "Tin");
        var tin = await f.Service.BLGuiTinNhanAsync(dto, CancellationToken.None);
        for (var i = 0; i < 2; i++)
        {
            await GuiAsync(f, tin.cuoc_tro_chuyen_id, "Tin " + i);
        }

        var lai = await f.Service.BLGuiTinNhanAsync(dto, CancellationToken.None);
        Assert.Equal(tin.id, lai.id);
    }

    [Fact]
    public async Task GuiAnh_GanDungFileCuaNguoiGui()
    {
        var f = new Fixture();
        var (a, b) = f.SeedHaiNguoi(banBe: true);
        f.CurrentUser.UserId = a;
        var tepId = Guid.CreateVersion7();

        var tin = await f.Service.BLGuiTinNhanAsync(
            new GuiTinNhanDto(null, b, Guid.CreateVersion7(), null, tepId), CancellationToken.None);

        Assert.Equal(LoaiTinNhan.tep_tin, tin.loai_tin_nhan);
        var goi = Assert.Single(f.FileLienKet.Calls);
        Assert.Equal(a, goi.NguoiDungId);
        Assert.Equal([tepId], goi.FileIds);
        Assert.Equal("tin_nhan", goi.LoaiDoiTuong);
        Assert.Equal(tin.id, goi.DoiTuongId);
    }

    [Fact]
    public async Task GuiAnh_FileKhongHopLe_KhongLuuTin()
    {
        var f = new Fixture(giaLapGiaoDichThat: true);
        var (a, b) = f.SeedHaiNguoi(banBe: true);
        f.CurrentUser.UserId = a;
        f.FileLienKet.Throw = new ValidationFailedException("tep_tin_id", "Tệp không hợp lệ.");

        await Assert.ThrowsAsync<ValidationFailedException>(() =>
            f.Service.BLGuiTinNhanAsync(
                new GuiTinNhanDto(null, b, Guid.CreateVersion7(), "Ảnh", Guid.CreateVersion7()), CancellationToken.None));

        Assert.Empty(f.TinNhanStore.All());
        Assert.Empty(f.Realtime.DaPhat);
        Assert.Empty(f.ThongBao.Requests);
    }

    [Fact]
    public async Task NguoiBiChan_KhongDuocLienHe()
    {
        var f = new Fixture();
        var (a, b) = f.SeedHaiNguoi();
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
        var (a, b) = f.SeedHaiNguoi(banBe: true);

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
        await f.Service.BLLayDanhSachHoiThoaiAsync(null, 50, null, null, CancellationToken.None);
        var soTruyVan3 = f.TinNhanRepo.SoLanTruyVan + f.HoiThoaiRepo.SoLanTruyVan - truoc;

        await TaoHoiThoaiAsync(f, toi, 20);
        truoc = f.TinNhanRepo.SoLanTruyVan + f.HoiThoaiRepo.SoLanTruyVan;
        var ds = await f.Service.BLLayDanhSachHoiThoaiAsync(null, 50, null, null, CancellationToken.None);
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

        var trang1 = await f.Service.BLLayDanhSachHoiThoaiAsync(null, 2, null, null, CancellationToken.None);
        var trang2 = await f.Service.BLLayDanhSachHoiThoaiAsync(null, 2, trang1[^1].ngay_cap_nhat, trang1[^1].id, CancellationToken.None);
        var trang3 = await f.Service.BLLayDanhSachHoiThoaiAsync(null, 2, trang2[^1].ngay_cap_nhat, trang2[^1].id, CancellationToken.None);

        Assert.Equal([2, 2, 1], [trang1.Count, trang2.Count, trang3.Count]);
        Assert.Equal(5, trang1.Concat(trang2).Concat(trang3).Select(d => d.id).Distinct().Count());
    }

    [Fact]
    public async Task DanhSachHoiThoai_TrungNgayCapNhatOBienTrang_KhongSotKhongLap()
    {
        var f = new Fixture();
        var toi = f.SeedHoSo("Toi");
        var ids = await TaoHoiThoaiAsync(f, toi, 5);
        foreach (var id in ids)
        {
            var hoiThoai = (await f.HoiThoaiRepo.DLGetByIdAsync(id, CancellationToken.None))!;
            hoiThoai.ngay_cap_nhat = f.Time.Now.UtcDateTime;
            await f.HoiThoaiRepo.DLUpdateAsync(hoiThoai, CancellationToken.None);
        }

        var daNhan = new List<Guid>();
        CuocTroChuyenDto? cuoi = null;
        for (var i = 0; i < 3; i++)
        {
            var trang = await f.Service.BLLayDanhSachHoiThoaiAsync(
                null, 2, cuoi?.ngay_cap_nhat, cuoi?.id, CancellationToken.None);
            daNhan.AddRange(trang.Select(d => d.id));
            cuoi = trang[^1];
        }

        Assert.Equal(5, daNhan.Count);
        Assert.Equal(5, daNhan.Distinct().Count());
    }

    private static async Task<(Fixture F, Guid A, Guid B, Guid HoiThoaiId)> TaoHoiThoaiBanBeAsync(bool giaLapGiaoDichThat = false)
    {
        var f = new Fixture(giaLapGiaoDichThat);
        var a = f.SeedHoSo("Nguyen A");
        var b = f.SeedHoSo("Tran B");
        f.SeedBanBe(a, b);
        f.CurrentUser.UserId = a;
        var tin = await f.Service.BLGuiTinNhanAsync(
            new GuiTinNhanDto(null, b, Guid.CreateVersion7(), "Tin 1"),
            CancellationToken.None);
        return (f, a, b, tin.cuoc_tro_chuyen_id);
    }

    private static Task<TinNhanDto> GuiAsync(Fixture f, Guid hoiThoaiId, string noiDung, Guid? ma = null) =>
        f.Service.BLGuiTinNhanAsync(
            new GuiTinNhanDto(hoiThoaiId, null, ma ?? Guid.CreateVersion7(), noiDung),
            CancellationToken.None);

    [Fact]
    public async Task GuiTin_CapSoLienTucTheoHoiThoai()
    {
        var (f, a, b, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        var tin2 = await GuiAsync(f, hoiThoaiId, "Tin 2");
        var tin3 = await GuiAsync(f, hoiThoaiId, "Tin 3");

        Assert.Equal(2, tin2.thu_tu);
        Assert.Equal(3, tin3.thu_tu);
        Assert.Equal(3, tin3.thu_tu_thay_doi);

        // Hội thoại khác đếm riêng.
        var c = f.SeedHoSo("Le C");
        f.SeedBanBe(a, c);
        var tinC = await f.Service.BLGuiTinNhanAsync(
            new GuiTinNhanDto(null, c, Guid.CreateVersion7(), "Chào C"),
            CancellationToken.None);
        Assert.Equal(1, tinC.thu_tu);

        var hoiThoai = await f.Service.BLXemHoiThoaiAsync(hoiThoaiId, CancellationToken.None);
        Assert.Equal(3, hoiThoai.thu_tu_cuoi);
        Assert.NotEqual(Guid.Empty, b);
    }

    [Fact]
    public async Task GuiTin_TrungMa_TraTinCuKhongTangSo()
    {
        var (f, _, _, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        var ma = Guid.CreateVersion7();
        var lan1 = await GuiAsync(f, hoiThoaiId, "Tin 2", ma);
        var lan2 = await GuiAsync(f, hoiThoaiId, "Tin 2", ma);

        Assert.Equal(lan1.id, lan2.id);
        Assert.Equal(lan1.thu_tu, lan2.thu_tu);
        Assert.Equal(2, (await f.Service.BLXemHoiThoaiAsync(hoiThoaiId, CancellationToken.None)).thu_tu_cuoi);
    }

    [Fact]
    public async Task GuiTin_DongThoiCungMa_ChiMotTin()
    {
        var (f, _, _, hoiThoaiId) = await TaoHoiThoaiBanBeAsync(giaLapGiaoDichThat: true);
        var ma = Guid.CreateVersion7();

        var ketQua = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => GuiAsync(f, hoiThoaiId, "Trùng", ma)));

        Assert.Single(ketQua.Select(t => t.id).Distinct());
        Assert.Equal(2, (await f.Service.BLXemHoiThoaiAsync(hoiThoaiId, CancellationToken.None)).thu_tu_cuoi);
        Assert.Equal(2, f.TinNhanStore.All().Count);
    }

    [Fact]
    public async Task GuiTin_DongThoiMaKhacNhau_SoLienTucKhongTrung()
    {
        var (f, _, _, hoiThoaiId) = await TaoHoiThoaiBanBeAsync(giaLapGiaoDichThat: true);

        var ketQua = await Task.WhenAll(Enumerable.Range(0, 20).Select(i => GuiAsync(f, hoiThoaiId, $"Tin {i}")));

        var soThuTu = ketQua.Select(t => t.thu_tu).Order().ToList();
        Assert.Equal(Enumerable.Range(2, 20).Select(x => (long)x), soThuTu);
        Assert.Equal(21, (await f.Service.BLXemHoiThoaiAsync(hoiThoaiId, CancellationToken.None)).thu_tu_cuoi);
    }

    [Fact]
    public async Task LichSu_PhanTrangTheoThuTu()
    {
        var (f, _, _, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        for (var i = 2; i <= 10; i++)
        {
            await GuiAsync(f, hoiThoaiId, $"Tin {i}");
        }

        var trang1 = await f.Service.BLLayTinNhanAsync(hoiThoaiId, 4, null, CancellationToken.None);
        Assert.Equal([7L, 8, 9, 10], trang1.Select(t => t.thu_tu));

        var trang2 = await f.Service.BLLayTinNhanAsync(hoiThoaiId, 4, trang1[0].thu_tu, CancellationToken.None);
        Assert.Equal([3L, 4, 5, 6], trang2.Select(t => t.thu_tu));
    }

    [Fact]
    public async Task TaiBu_TraTinSauMocKemCoConNua()
    {
        var (f, _, _, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        for (var i = 2; i <= 6; i++)
        {
            await GuiAsync(f, hoiThoaiId, $"Tin {i}");
        }

        var trang1 = await f.Service.BLTaiBuTinNhanAsync(hoiThoaiId, 1, 3, CancellationToken.None);
        Assert.Equal([2L, 3, 4], trang1.tin_nhan.Select(t => t.thu_tu_thay_doi));
        Assert.True(trang1.con_nua);

        var trang2 = await f.Service.BLTaiBuTinNhanAsync(hoiThoaiId, 4, 3, CancellationToken.None);
        Assert.Equal([5L, 6], trang2.tin_nhan.Select(t => t.thu_tu_thay_doi));
        Assert.False(trang2.con_nua);

        var hetRoi = await f.Service.BLTaiBuTinNhanAsync(hoiThoaiId, 6, 3, CancellationToken.None);
        Assert.Empty(hetRoi.tin_nhan);
        Assert.False(hetRoi.con_nua);
    }

    [Fact]
    public async Task TaiBu_TinDaXoaTraKhongNoiDung_NguoiNgoaiBiTuChoi()
    {
        var (f, _, _, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        var tin = f.TinNhanStore.All().Single();
        tin.ngay_xoa = f.Time.GetUtcNow().UtcDateTime;
        tin.thu_tu_thay_doi = 5;
        f.TinNhanStore.TryReplace(tin);

        var ketQua = await f.Service.BLTaiBuTinNhanAsync(hoiThoaiId, 1, 0, CancellationToken.None);
        var dong = Assert.Single(ketQua.tin_nhan);
        Assert.True(dong.da_xoa);
        Assert.Null(dong.noi_dung);

        f.CurrentUser.UserId = f.SeedHoSo("Nguoi la");
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            f.Service.BLTaiBuTinNhanAsync(hoiThoaiId, 0, 0, CancellationToken.None));
    }

    [Fact]
    public async Task GuiTin_PhatTinNhanMoiChoNguoiNhanVaMayKhacCuaNguoiGuiTheoThuTu()
    {
        var (f, a, b, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        f.Realtime.Xoa();

        var tin2 = await GuiAsync(f, hoiThoaiId, "Tin 2");
        var tin3 = await GuiAsync(f, hoiThoaiId, "Tin 3");

        Assert.All(f.Realtime.DaPhat, p => Assert.Equal(SuKienRealtime.TinNhanMoi, p.SuKien));
        var choNguoiGui = f.Realtime.DaPhat.Where(p => p.TaiKhoanId == a).Select(p => Assert.IsType<TinNhanDto>(p.DuLieu)).ToList();
        Assert.Equal([tin2.id, tin3.id], choNguoiGui.Select(t => t.id));
        Assert.All(choNguoiGui, t => Assert.True(t.la_cua_toi));
        Assert.All(choNguoiGui, t => Assert.NotNull(t.ma_tin_nhan_client));
        var daPhat = f.Realtime.DaPhat.Where(p => p.TaiKhoanId == b).ToList();
        Assert.Equal(4, f.Realtime.DaPhat.Count);
        var goi = daPhat.Select(p => Assert.IsType<TinNhanDto>(p.DuLieu)).ToList();
        Assert.Equal([tin2.id, tin3.id], goi.Select(t => t.id));
        Assert.Equal([2L, 3L], goi.Select(t => t.thu_tu));
        Assert.All(goi, t =>
        {
            Assert.Equal(hoiThoaiId, t.cuoc_tro_chuyen_id);
            Assert.False(t.la_cua_toi);
            Assert.Null(t.ma_tin_nhan_client);
            Assert.Equal(a, t.nguoi_gui_id);
        });
    }

    [Fact]
    public async Task GuiTin_TrungMa_KhongPhatLai()
    {
        var (f, _, _, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        var ma = Guid.CreateVersion7();
        await GuiAsync(f, hoiThoaiId, "Tin 2", ma);
        var truoc = f.Realtime.DaPhat.Count;

        await GuiAsync(f, hoiThoaiId, "Tin 2", ma);

        Assert.Equal(truoc, f.Realtime.DaPhat.Count);
    }

    [Fact]
    public async Task GuiTin_LoiPhat_VanTraTinVaTinDaLuu()
    {
        var (f, _, _, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        f.BoPhat.NemLoi = true;

        var tin2 = await GuiAsync(f, hoiThoaiId, "Tin 2");

        Assert.Equal(2, tin2.thu_tu);
        Assert.Equal(2, (await f.Service.BLXemHoiThoaiAsync(hoiThoaiId, CancellationToken.None)).thu_tu_cuoi);
    }

    [Fact]
    public async Task GuiTin_GhiDongPushLoi_HoanTacTin_VaKhongPhat()
    {
        var (f, _, _, hoiThoaiId) = await TaoHoiThoaiBanBeAsync(giaLapGiaoDichThat: true);
        f.Realtime.Xoa();
        f.ThongBao.NemLoi = true;

        await Assert.ThrowsAsync<InvalidOperationException>(() => GuiAsync(f, hoiThoaiId, "Tin 2"));

        Assert.Single(f.TinNhanStore.All());
        Assert.Empty(f.Realtime.DaPhat);
    }

    [Fact]
    public async Task GuiTin_GhiDongPushTenVaNoiDungChoNguoiNhan()
    {
        var (f, _, b, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        f.ThongBao.Requests.Clear();

        var tin = await GuiAsync(f, hoiThoaiId, "  Hôm nay tập chân  ");

        var r = Assert.Single(f.ThongBao.Requests);
        Assert.Equal(b, r.TaiKhoanId);
        Assert.Equal("tin_nhan", r.LoaiThongBao);
        Assert.Equal("Nguyen A", r.TieuDe);
        Assert.Equal("Hôm nay tập chân", r.NoiDung);
        Assert.Equal(hoiThoaiId, r.DoiTuongId);
        Assert.Equal($"tin_nhan:{tin.id}", r.MaChongTrung);
    }

    [Fact]
    public async Task GuiTin_NoiDungDai_CatKhoang200KyTu()
    {
        var (f, _, _, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        f.ThongBao.Requests.Clear();

        await GuiAsync(f, hoiThoaiId, new string('a', 500));

        var noiDung = Assert.Single(f.ThongBao.Requests).NoiDung!;
        Assert.Equal(new string('a', 200) + "…", noiDung);
    }

    [Fact]
    public async Task GuiTin_ChiCoTep_PushNoiTepDinhKem()
    {
        var (f, _, _, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        f.ThongBao.Requests.Clear();

        await f.Service.BLGuiTinNhanAsync(
            new GuiTinNhanDto(hoiThoaiId, null, Guid.CreateVersion7(), null, Guid.CreateVersion7()), CancellationToken.None);

        Assert.Equal("Đã gửi một tệp đính kèm.", Assert.Single(f.ThongBao.Requests).NoiDung);
    }

    [Fact]
    public async Task GuiTin_TinChoTuNguoiLa_PushKhongLoNoiDung()
    {
        var f = new Fixture();
        var (a, b) = f.SeedHaiNguoi();
        f.CurrentUser.UserId = a;

        await GuiTinChoAsync(f, b, "Bí mật sức khỏe của tôi");

        var r = Assert.Single(f.ThongBao.Requests);
        Assert.Equal(b, r.TaiKhoanId);
        Assert.Equal("Nguyen A", r.TieuDe);
        Assert.DoesNotContain("Bí mật", r.NoiDung);
    }

    [Fact]
    public async Task GuiTin_NguoiNhanTatChuong_KhongGhiDongPush_BatLaiThiCo()
    {
        var (f, a, b, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        f.ThongBao.Requests.Clear();
        f.CurrentUser.UserId = b;
        await f.Service.BLDatTatThongBaoAsync(hoiThoaiId, true, CancellationToken.None);
        f.CurrentUser.UserId = a;

        await GuiAsync(f, hoiThoaiId, "Tin khi tắt chuông");
        Assert.Empty(f.ThongBao.Requests);

        f.CurrentUser.UserId = b;
        Assert.True((await f.Service.BLXemHoiThoaiAsync(hoiThoaiId, CancellationToken.None)).tat_thong_bao);
        await f.Service.BLDatTatThongBaoAsync(hoiThoaiId, false, CancellationToken.None);
        Assert.False((await f.Service.BLXemHoiThoaiAsync(hoiThoaiId, CancellationToken.None)).tat_thong_bao);
        f.CurrentUser.UserId = a;
        await GuiAsync(f, hoiThoaiId, "Tin khi bật lại");
        Assert.Single(f.ThongBao.Requests);
    }

    [Fact]
    public async Task TatChuong_ChiMotBenKhongAnhHuongBenKia()
    {
        var (f, a, b, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        f.CurrentUser.UserId = a;
        await f.Service.BLDatTatThongBaoAsync(hoiThoaiId, true, CancellationToken.None);
        f.ThongBao.Requests.Clear();

        f.CurrentUser.UserId = b;
        await GuiAsync(f, hoiThoaiId, "B gửi cho A");
        Assert.Empty(f.ThongBao.Requests);

        f.CurrentUser.UserId = a;
        await GuiAsync(f, hoiThoaiId, "A gửi cho B");
        Assert.Equal(b, Assert.Single(f.ThongBao.Requests).TaiKhoanId);
    }

    [Fact]
    public async Task TatChuong_NguoiNgoai_BiTuChoi()
    {
        var (f, _, _, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        f.CurrentUser.UserId = f.SeedHoSo("Nguoi la");

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            f.Service.BLDatTatThongBaoAsync(hoiThoaiId, true, CancellationToken.None));
    }

    [Fact]
    public async Task ThuHoi_HuyDongPushChuaGuiCuaNguoiNhan()
    {
        var (f, _, b, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        var tin = await GuiAsync(f, hoiThoaiId, "Tin 2");

        await f.Service.BLThuHoiTinNhanAsync(tin.id, CancellationToken.None);

        var huy = Assert.Single(f.ThongBao.DaHuy);
        Assert.Equal(b, huy.TaiKhoanId);
        Assert.Equal($"tin_nhan:{tin.id}", huy.Ma);
    }

    [Fact]
    public async Task GuiTin_NguoiNhanDaRoi_KhongGhiDongPush()
    {
        var (f, a, b, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        f.ThongBao.Requests.Clear();
        f.CurrentUser.UserId = a;
        // Người nhận rời giữa lúc đang gửi (sau khi kiểm tra, trước khi ghi push).
        f.FileLienKet.KhiGan = () => f.ThanhVienStore.Find(hoiThoaiId, b)!.ngay_roi = f.Time.GetUtcNow().UtcDateTime;

        await f.Service.BLGuiTinNhanAsync(
            new GuiTinNhanDto(hoiThoaiId, null, Guid.CreateVersion7(), "Gửi cho người đã rời", Guid.CreateVersion7()), CancellationToken.None);

        Assert.Empty(f.ThongBao.Requests);
    }

    [Fact]
    public async Task ThuHoi_HuyMotLanChoThanhVienConLai_BoNguoiThuHoiVaNguoiDaRoi()
    {
        var (f, a, b, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        var tin = await GuiAsync(f, hoiThoaiId, "Tin 2");
        f.ThanhVienStore.Find(hoiThoaiId, b)!.ngay_roi = f.Time.GetUtcNow().UtcDateTime;

        await f.Service.BLThuHoiTinNhanAsync(tin.id, CancellationToken.None);

        Assert.Equal(1, f.ThongBao.LanGoiHuy);
        Assert.Empty(f.ThongBao.DaHuy);
        Assert.DoesNotContain(f.ThongBao.DaHuy, h => h.TaiKhoanId == a);
    }

    [Fact]
    public async Task GuiTin_BiTuChoi_KhongPhat()
    {
        var f = new Fixture();
        var (a, b) = f.SeedHaiNguoi();
        f.CurrentUser.UserId = a;
        await GuiTinChoAsync(f, b, "Tin 1");
        f.Realtime.Xoa();

        await Assert.ThrowsAsync<BusinessRuleException>(() => GuiTinChoAsync(f, b, "Tin 2"));

        Assert.Empty(f.Realtime.DaPhat);
    }

    [Fact]
    public async Task ThuHoi_ChiNguoiGuiDuocThuHoi()
    {
        var (f, a, b, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        var tin = await GuiAsync(f, hoiThoaiId, "Tin 2");

        f.CurrentUser.UserId = b;
        await Assert.ThrowsAsync<ForbiddenException>(() => f.Service.BLThuHoiTinNhanAsync(tin.id, CancellationToken.None));

        f.CurrentUser.UserId = f.SeedHoSo("Nguoi la");
        await Assert.ThrowsAsync<ForbiddenException>(() => f.Service.BLThuHoiTinNhanAsync(tin.id, CancellationToken.None));

        f.CurrentUser.UserId = a;
        await Assert.ThrowsAsync<NotFoundException>(() => f.Service.BLThuHoiTinNhanAsync(Guid.NewGuid(), CancellationToken.None));
        Assert.Null(f.TinNhanStore.Find(tin.id)!.ngay_xoa);
    }

    [Fact]
    public async Task ThuHoi_LaySoMoiVaApiKhongTraNoiDung()
    {
        var (f, a, b, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        var tin2 = await GuiAsync(f, hoiThoaiId, "Tin 2");
        await GuiAsync(f, hoiThoaiId, "Tin 3");

        var ketQua = await f.Service.BLThuHoiTinNhanAsync(tin2.id, CancellationToken.None);

        Assert.True(ketQua.da_xoa);
        Assert.Null(ketQua.noi_dung);
        Assert.Equal(2, ketQua.thu_tu);
        Assert.Equal(4, ketQua.thu_tu_thay_doi);
        Assert.Equal(4, (await f.Service.BLXemHoiThoaiAsync(hoiThoaiId, CancellationToken.None)).thu_tu_cuoi);

        // Lịch sử vẫn có dòng đã thu hồi (không nội dung) ở đúng vị trí; tải bù thấy thay đổi.
        f.CurrentUser.UserId = b;
        var lichSu = await f.Service.BLLayTinNhanAsync(hoiThoaiId, 10, null, CancellationToken.None);
        Assert.Equal([1L, 2, 3], lichSu.Select(x => x.thu_tu));
        var dong = lichSu.Single(x => x.id == tin2.id);
        Assert.True(dong.da_xoa);
        Assert.Null(dong.noi_dung);

        var taiBu = await f.Service.BLTaiBuTinNhanAsync(hoiThoaiId, 3, 0, CancellationToken.None);
        var thayDoi = Assert.Single(taiBu.tin_nhan);
        Assert.Equal(tin2.id, thayDoi.id);
        Assert.True(thayDoi.da_xoa);
        Assert.Null(thayDoi.noi_dung);
        Assert.Equal(a, thayDoi.nguoi_gui_id);
    }

    [Fact]
    public async Task ThuHoi_PhatTinNhanThayDoiChoMoiThanhVien()
    {
        var (f, a, b, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        var tin2 = await GuiAsync(f, hoiThoaiId, "Tin 2");
        f.Realtime.Xoa();

        await f.Service.BLThuHoiTinNhanAsync(tin2.id, CancellationToken.None);

        Assert.Equal(2, f.Realtime.DaPhat.Count);
        Assert.All(f.Realtime.DaPhat, p => Assert.Equal(SuKienRealtime.TinNhanThayDoi, p.SuKien));
        Assert.Equivalent(new[] { a, b }, f.Realtime.DaPhat.Select(p => p.TaiKhoanId));
        var goi = Assert.IsType<TinNhanThayDoiSuKien>(f.Realtime.DaPhat[0].DuLieu);
        Assert.Equal(tin2.id, goi.id);
        Assert.Equal(hoiThoaiId, goi.cuoc_tro_chuyen_id);
        Assert.Equal(3, goi.thu_tu_thay_doi);
    }

    [Fact]
    public async Task ThuHoi_LanHai_KhongLaySoMoiVaKhongPhatLai()
    {
        var (f, _, _, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        var tin2 = await GuiAsync(f, hoiThoaiId, "Tin 2");
        var lanDau = await f.Service.BLThuHoiTinNhanAsync(tin2.id, CancellationToken.None);
        f.Realtime.Xoa();

        var lanHai = await f.Service.BLThuHoiTinNhanAsync(tin2.id, CancellationToken.None);

        Assert.Equal(lanDau.thu_tu_thay_doi, lanHai.thu_tu_thay_doi);
        Assert.Equal(3, (await f.Service.BLXemHoiThoaiAsync(hoiThoaiId, CancellationToken.None)).thu_tu_cuoi);
        Assert.Empty(f.Realtime.DaPhat);
    }

    [Fact]
    public async Task ThuHoi_LoiPhat_VanThuHoiDuoc()
    {
        var (f, _, _, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        var tin2 = await GuiAsync(f, hoiThoaiId, "Tin 2");
        f.BoPhat.NemLoi = true;

        var ketQua = await f.Service.BLThuHoiTinNhanAsync(tin2.id, CancellationToken.None);

        Assert.True(ketQua.da_xoa);
        Assert.NotNull(f.TinNhanStore.Find(tin2.id)!.ngay_xoa);
    }

    [Fact]
    public async Task ThuHoi_GiamSoChuaDocCuaNguoiNhan()
    {
        var (f, a, b, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        var tin2 = await GuiAsync(f, hoiThoaiId, "Tin 2");
        await GuiAsync(f, hoiThoaiId, "Tin 3");
        f.CurrentUser.UserId = b;
        Assert.Equal(3, (await f.Service.BLXemHoiThoaiAsync(hoiThoaiId, CancellationToken.None)).so_chua_doc);
        var danhSach = await f.Service.BLLayDanhSachHoiThoaiAsync(null, 10, null, null, CancellationToken.None);
        Assert.Equal(3, danhSach.Single().so_chua_doc);

        f.CurrentUser.UserId = a;
        await f.Service.BLThuHoiTinNhanAsync(tin2.id, CancellationToken.None);

        f.CurrentUser.UserId = b;
        Assert.Equal(2, (await f.Service.BLXemHoiThoaiAsync(hoiThoaiId, CancellationToken.None)).so_chua_doc);
        Assert.Equal(2, (await f.Service.BLLayDanhSachHoiThoaiAsync(null, 10, null, null, CancellationToken.None)).Single().so_chua_doc);
    }

    [Fact]
    public async Task ThuHoi_TinCuoi_DanhSachHienDaThuHoiKhongLoNoiDung()
    {
        var (f, a, b, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        var tin2 = await GuiAsync(f, hoiThoaiId, "Bí mật");
        await f.Service.BLThuHoiTinNhanAsync(tin2.id, CancellationToken.None);

        foreach (var nguoi in new[] { a, b })
        {
            f.CurrentUser.UserId = nguoi;
            var danhSach = await f.Service.BLLayDanhSachHoiThoaiAsync(null, 10, null, null, CancellationToken.None);
            Assert.Equal("Tin nhắn đã được thu hồi", danhSach.Single().tin_nhan_cuoi);
            Assert.Equal("Tin nhắn đã được thu hồi", (await f.Service.BLXemHoiThoaiAsync(hoiThoaiId, CancellationToken.None)).tin_nhan_cuoi);
        }

        // Số chưa đọc của người nhận vẫn không đếm tin đã thu hồi.
        Assert.Equal(1, (await f.Service.BLXemHoiThoaiAsync(hoiThoaiId, CancellationToken.None)).so_chua_doc);
    }

    [Fact]
    public async Task DaDoc_NguoiGuiThayMocDocVaNhanSuKien()
    {
        var (f, a, b, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        f.Time.Now = f.Time.Now.AddMinutes(1);
        f.Realtime.Xoa();

        f.CurrentUser.UserId = b;
        await f.Service.BLDanhDauDaDocAsync(hoiThoaiId, CancellationToken.None);

        var p = Assert.Single(f.Realtime.DaPhat);
        Assert.Equal(a, p.TaiKhoanId);
        Assert.Equal(SuKienRealtime.DaDoc, p.SuKien);
        var goi = Assert.IsType<DaDocSuKien>(p.DuLieu);
        Assert.Equal(hoiThoaiId, goi.cuoc_tro_chuyen_id);
        Assert.Equal(b, goi.tai_khoan_id);
        Assert.Equal(f.Time.Now.UtcDateTime, goi.ngay_doc_den);

        f.CurrentUser.UserId = a;
        var hoiThoai = await f.Service.BLXemHoiThoaiAsync(hoiThoaiId, CancellationToken.None);
        Assert.Equal(f.Time.Now.UtcDateTime, hoiThoai.doi_phuong_doc_den);
        Assert.Equal(0, hoiThoai.so_chua_doc);
        Assert.Equal(f.Time.Now.UtcDateTime, (await f.Service.BLLayDanhSachHoiThoaiAsync(null, 10, null, null, CancellationToken.None)).Single().doi_phuong_doc_den);
    }

    [Fact]
    public async Task DaDoc_KhongThanhVienBiTuChoi()
    {
        var (f, _, _, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        f.CurrentUser.UserId = f.SeedHoSo("Nguoi la");

        await Assert.ThrowsAsync<ForbiddenException>(() => f.Service.BLDanhDauDaDocAsync(hoiThoaiId, CancellationToken.None));
    }

    [Fact]
    public async Task DaDoc_GopTrongHaiGiayVaChiTienLen()
    {
        var (f, a, b, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        f.CurrentUser.UserId = b;
        var goc = f.Time.Now;

        f.Time.Now = goc.AddSeconds(10);
        await f.Service.BLDanhDauDaDocAsync(hoiThoaiId, CancellationToken.None);
        Assert.Equal(goc.AddSeconds(10).UtcDateTime, f.ThanhVienStore.Find(hoiThoaiId, b)!.ngay_doc_den);
        Assert.Single(f.Realtime.DaPhat, p => p.SuKien == SuKienRealtime.DaDoc);

        // Trong 2 giây kể từ lần trước: bỏ qua, không ghi, không phát.
        f.Time.Now = goc.AddSeconds(11);
        await f.Service.BLDanhDauDaDocAsync(hoiThoaiId, CancellationToken.None);
        Assert.Equal(goc.AddSeconds(10).UtcDateTime, f.ThanhVienStore.Find(hoiThoaiId, b)!.ngay_doc_den);
        Assert.Single(f.Realtime.DaPhat, p => p.SuKien == SuKienRealtime.DaDoc);

        // Đủ 2 giây và có tin mới: tiến lên và phát.
        f.CurrentUser.UserId = a;
        await GuiAsync(f, hoiThoaiId, "Tin nữa");
        f.CurrentUser.UserId = b;
        f.Time.Now = goc.AddSeconds(12);
        await f.Service.BLDanhDauDaDocAsync(hoiThoaiId, CancellationToken.None);
        Assert.Equal(goc.AddSeconds(12).UtcDateTime, f.ThanhVienStore.Find(hoiThoaiId, b)!.ngay_doc_den);
        Assert.Equal(2, f.Realtime.DaPhat.Count(p => p.SuKien == SuKienRealtime.DaDoc));

        // Đồng hồ lùi (lệch giờ giữa các máy): mốc không bao giờ lùi và không phát.
        f.Time.Now = goc.AddSeconds(5);
        await f.Service.BLDanhDauDaDocAsync(hoiThoaiId, CancellationToken.None);
        Assert.Equal(goc.AddSeconds(12).UtcDateTime, f.ThanhVienStore.Find(hoiThoaiId, b)!.ngay_doc_den);
        Assert.Equal(2, f.Realtime.DaPhat.Count(p => p.SuKien == SuKienRealtime.DaDoc));
    }

    [Fact]
    public async Task DaDoc_KhongCoTinChuaDoc_GiuNguyenGioDaXem()
    {
        var (f, _, b, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        f.CurrentUser.UserId = b;
        f.Time.Now = f.Time.Now.AddMinutes(1);
        var lucXem = f.Time.Now.UtcDateTime;
        await f.Service.BLDanhDauDaDocAsync(hoiThoaiId, CancellationToken.None);
        f.Realtime.Xoa();

        f.Time.Now = f.Time.Now.AddHours(3);
        await f.Service.BLDanhDauDaDocAsync(hoiThoaiId, CancellationToken.None);

        Assert.Equal(lucXem, f.ThanhVienStore.Find(hoiThoaiId, b)!.ngay_doc_den);
        Assert.Empty(f.Realtime.DaPhat);
    }

    [Fact]
    public async Task GuiTin_TraLoiTinChuaDoc_PhatDaDocMotLan()
    {
        var (f, a, b, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        f.CurrentUser.UserId = b;
        f.Time.Now = f.Time.Now.AddMinutes(1);
        var lucTraLoi = f.Time.Now.UtcDateTime;
        f.Realtime.Xoa();

        await GuiAsync(f, hoiThoaiId, "Trả lời");
        f.Time.Now = f.Time.Now.AddMinutes(1);
        await GuiAsync(f, hoiThoaiId, "Nói thêm");

        var p = Assert.Single(f.Realtime.DaPhat, p => p.SuKien == SuKienRealtime.DaDoc);
        Assert.Equal(a, p.TaiKhoanId);
        Assert.Equal(new DaDocSuKien(hoiThoaiId, b, lucTraLoi), p.DuLieu);
        Assert.Equal(lucTraLoi, f.ThanhVienStore.Find(hoiThoaiId, b)!.ngay_doc_den);
    }

    [Fact]
    public async Task GuiTinNhom_TraLoiTinChuaDoc_PhatDaDocChoNguoiKhac()
    {
        var f = new Fixture();
        var (nhom, _, nguoi) = f.SeedNhom(3);
        f.CurrentUser.UserId = nguoi[0];
        await GuiAsync(f, nhom.Id, "Chào cả nhóm");
        Assert.DoesNotContain(f.Realtime.DaPhat, p => p.SuKien == SuKienRealtime.DaDoc);

        f.CurrentUser.UserId = nguoi[1];
        f.Time.Now = f.Time.Now.AddMinutes(1);
        await GuiAsync(f, nhom.Id, "Chào HLV");

        var daDoc = f.Realtime.DaPhat.Where(p => p.SuKien == SuKienRealtime.DaDoc).ToList();
        Assert.Equal(new[] { nguoi[0], nguoi[2] }.Order(), daDoc.Select(p => p.TaiKhoanId).Order());
        Assert.All(daDoc, p => Assert.Equal(new DaDocSuKien(nhom.Id, nguoi[1], f.Time.Now.UtcDateTime), p.DuLieu));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task TraLoiTinNhanCho_BaoCaHaiTaiLaiHoiThoai(bool chapNhan)
    {
        var f = new Fixture();
        var (a, b) = f.SeedHaiNguoi();
        f.CurrentUser.UserId = a;
        var tin = await GuiTinChoAsync(f, b, "Xin chào");
        f.CurrentUser.UserId = b;
        f.Realtime.Xoa();

        Task<CuocTroChuyenDto> TraLoiAsync() => chapNhan
            ? f.Service.BLChapNhanHoiThoaiAsync(tin.cuoc_tro_chuyen_id, CancellationToken.None)
            : f.Service.BLTuChoiHoiThoaiAsync(tin.cuoc_tro_chuyen_id, CancellationToken.None);
        await TraLoiAsync();
        // Bấm lại không đổi gì nên không phát thêm.
        await TraLoiAsync();

        Assert.Equal(new[] { a, b }.Order(), f.Realtime.DaPhat.Select(p => p.TaiKhoanId).Order());
        Assert.All(f.Realtime.DaPhat, p =>
        {
            Assert.Equal(SuKienRealtime.HoiThoaiThayDoi, p.SuKien);
            Assert.Equal(new HoiThoaiThayDoiSuKien(tin.cuoc_tro_chuyen_id, "trang_thai"), p.DuLieu);
        });
    }

    private static Task<TinNhanDto> GuiTinChoAsync(Fixture f, Guid nguoiNhan, string noiDung) =>
        f.Service.BLGuiTinNhanAsync(
            new GuiTinNhanDto(null, nguoiNhan, Guid.CreateVersion7(), noiDung),
            CancellationToken.None);

    [Fact]
    public async Task GuiTinNhom_PhatTinNhanMoiChoMoiThanhVienKhongChoNguoiDaRoi()
    {
        var f = new Fixture();
        var (nhom, _, nguoi) = f.SeedNhom(4);
        f.ThanhVienStore.Roi(nhom.Id, nguoi[3], f.Time.GetUtcNow().UtcDateTime);
        f.CurrentUser.UserId = nguoi[1];

        var tin = await f.Service.BLGuiTinNhanAsync(
            new GuiTinNhanDto(nhom.Id, null, Guid.CreateVersion7(), "Chào cả nhóm"), CancellationToken.None);

        Assert.True(tin.la_cua_toi);
        var daPhat = f.Realtime.DaPhat.Where(p => p.SuKien == SuKienRealtime.TinNhanMoi).ToList();
        Assert.Equal(nguoi.Take(3).OrderBy(i => i), daPhat.Select(p => p.TaiKhoanId).OrderBy(i => i));
        Assert.All(daPhat, p => Assert.Equal(p.TaiKhoanId == nguoi[1], ((TinNhanDto)p.DuLieu).la_cua_toi));
        Assert.Equal(new[] { nguoi[0], nguoi[2] }.OrderBy(i => i), f.ThongBao.Requests.Select(r => r.TaiKhoanId).OrderBy(i => i));
    }

    [Fact]
    public async Task GuiTinNhom_GuiLaiCungMa_TraTinCuKhongTaoThem()
    {
        var f = new Fixture();
        var (nhom, _, nguoi) = f.SeedNhom(3);
        f.CurrentUser.UserId = nguoi[1];
        var ma = Guid.CreateVersion7();

        var lan1 = await f.Service.BLGuiTinNhanAsync(new GuiTinNhanDto(nhom.Id, null, ma, "Một"), CancellationToken.None);
        var lan2 = await f.Service.BLGuiTinNhanAsync(new GuiTinNhanDto(nhom.Id, null, ma, "Một"), CancellationToken.None);

        Assert.Equal(lan1.id, lan2.id);
        Assert.Single(f.TinNhanStore.All());
        Assert.Equal(1, f.HoiThoaiStore.Find(nhom.Id)!.thu_tu_cuoi);
    }

    [Fact]
    public async Task GuiTinNhom_LoTrinhDongHoacNguoiGuiKhongThuocNhom_BiTuChoi()
    {
        var f = new Fixture();
        var (nhom, loTrinh, nguoi) = f.SeedNhom(3);
        f.CurrentUser.UserId = Guid.CreateVersion7();
        await Assert.ThrowsAsync<ForbiddenException>(() => f.Service.BLGuiTinNhanAsync(
            new GuiTinNhanDto(nhom.Id, null, Guid.CreateVersion7(), "Xin chào"), CancellationToken.None));

        f.CurrentUser.UserId = nguoi[1];
        loTrinh.trang_thai = TrangThaiLoTrinh.hoan_thanh;
        f.LoTrinhStore.TryReplace(loTrinh);
        var loi = await Assert.ThrowsAsync<BusinessRuleException>(() => f.Service.BLGuiTinNhanAsync(
            new GuiTinNhanDto(nhom.Id, null, Guid.CreateVersion7(), "Xin chào"), CancellationToken.None));
        Assert.Equal(BizErrorCodes.GroupChatReadOnly, loi.Code);
        Assert.Empty(f.TinNhanStore.All());
    }

    [Fact]
    public async Task DaDoc_TinMoiNgaySauMoc_VanGhi()
    {
        var (f, a, b, hoiThoaiId) = await TaoHoiThoaiBanBeAsync();
        f.CurrentUser.UserId = b;
        f.Time.Now = f.Time.Now.AddSeconds(10);
        await GuiAsync(f, hoiThoaiId, "Trả lời");
        f.CurrentUser.UserId = a;
        f.Time.Now = f.Time.Now.AddMilliseconds(500);
        await GuiAsync(f, hoiThoaiId, "Đáp ngay");
        f.Realtime.Xoa();

        // Mới nửa giây sau mốc trước nhưng có tin mới: 204 mà không ghi thì số chưa đọc kẹt lại.
        f.CurrentUser.UserId = b;
        f.Time.Now = f.Time.Now.AddMilliseconds(500);
        await f.Service.BLDanhDauDaDocAsync(hoiThoaiId, CancellationToken.None);

        Assert.Equal(f.Time.Now.UtcDateTime, f.ThanhVienStore.Find(hoiThoaiId, b)!.ngay_doc_den);
        Assert.Single(f.Realtime.DaPhat, p => p.SuKien == SuKienRealtime.DaDoc);
    }
}
