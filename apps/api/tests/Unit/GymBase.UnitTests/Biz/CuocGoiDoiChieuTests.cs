using GymBase.BLBiz.BLNguoiDung;
using System.Security.Cryptography;
using System.Text;
using GymBase.Base.Auth;
using GymBase.Base.Exceptions;
using GymBase.BLBiz.BLCuocGoi;
using GymBase.BLBiz.BLNhanTin;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.TestDoubles;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit;

namespace GymBase.UnitTests.Biz;

/// <summary>Webhook LiveKit, mất kết nối quá 30 giây, đối chiếu phòng và đóng cuộc gọi khi chặn.</summary>
public sealed class CuocGoiDoiChieuTests
{
    private const string Khoa = "khoa-api";
    private const string BiMat = "bi-mat-bi-mat-bi-mat-bi-mat-32";

    private sealed class DongHo(DateTimeOffset now) : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = now;

        public override DateTimeOffset GetUtcNow() => Now;
    }

    private sealed class NguoiDung : ICurrentUser
    {
        public Guid? UserId { get; set; }

        public string? UserName { get; set; }

        public Guid? SessionId { get; set; }
    }

    private sealed class Fixture
    {
        public DongHo Time { get; } = new(new DateTimeOffset(2026, 12, 10, 8, 0, 0, TimeSpan.Zero));
        public NguoiDung User { get; } = new();
        public FakePhongGoi Phong { get; } = new();
        public InMemoryStore<cuoc_tro_chuyen> HoiThoaiStore { get; } = new();
        public InMemoryThanhVienHoiThoaiStore ThanhVienHoiThoaiStore { get; } = new();
        public InMemoryStore<tin_nhan> TinNhanStore { get; } = new();
        public InMemoryStore<cuoc_goi> CuocGoiStore { get; } = new();
        public InMemoryCuocGoiThanhVienStore CuocGoiThanhVienStore { get; } = new();
        public CuocGoiService Service { get; }
        public CuocGoiDoiChieuService DoiChieu { get; }
        public LiveKitWebhookService Webhook { get; }

        public Fixture()
        {
            var hoiThoai = new InMemoryCuocTroChuyenRepository(HoiThoaiStore, ThanhVienHoiThoaiStore);
            var tinNhan = new InMemoryTinNhanRepository(TinNhanStore, ThanhVienHoiThoaiStore);
            var loTrinhs = new InMemoryLoTrinhRepository(
                new InMemoryStore<lo_trinh>(), new InMemoryStore<lich_nhiem_vu>(), new InMemoryStore<lo_trinh_thanh_vien>(), new InMemoryStore<nhat_ky_hoat_dong>(),
                new InMemoryStore<lo_trinh_nhap>(), new GiaLapSuCo());
            var repo = new InMemoryCuocGoiRepository(CuocGoiStore, CuocGoiThanhVienStore);
            var cauHinh = Options.Create(new CuocGoiOptions());
            Service = new CuocGoiService(
                repo,
                hoiThoai,
                loTrinhs,
                new InMemoryChanTaiKhoanRepository(new InMemoryChanTaiKhoanStore()),
                Phong,
                new FakeChuongGoi(),
                new FakeRealtimePublisher(),
                new TenNguoiDungService(new InMemoryHoSoNguoiDungRepository(new InMemoryHoSoNguoiDungStore(), new InMemoryChiSoCoTheStore()), new FakeTaiKhoanHoTen()),
                new TinNhanCuocGoiService(hoiThoai, tinNhan, loTrinhs, new FakeRealtimePublisher(), new ThongBaoTaoGhiLai(), NullLogger<TinNhanCuocGoiService>.Instance),
                new NoOpGiaoDich(),
                User,
                Time,
                cauHinh,
                NullLogger<CuocGoiService>.Instance);
            DoiChieu = new CuocGoiDoiChieuService(
                repo, Service, Phong, new TinhTrangLiveKit(), Time, cauHinh, NullLogger<CuocGoiDoiChieuService>.Instance);
            Webhook = new LiveKitWebhookService(
                repo,
                Service,
                Phong,
                Options.Create(new LiveKitOptions { Url = "wss://x", ApiKey = Khoa, ApiSecret = BiMat }),
                Time,
                NullLogger<LiveKitWebhookService>.Instance);
        }

        /// <summary>Cuộc gọi đã được nghe (đang nói) giữa hai người mới.</summary>
        public async Task<(Guid A, Guid B, Guid Id)> DangNoiAsync()
        {
            var a = Guid.CreateVersion7();
            var b = Guid.CreateVersion7();
            var hoiThoai = new cuoc_tro_chuyen
            {
                Id = Guid.CreateVersion7(),
                loai_cuoc_tro_chuyen = LoaiCuocTroChuyen.truc_tiep,
                ma_hoi_thoai_doi = $"{a}|{b}",
                trang_thai_hoi_thoai = TrangThaiHoiThoai.da_chap_nhan,
                nguoi_khoi_tao_id = a,
            };
            HoiThoaiStore.TryAdd(hoiThoai);
            ThanhVienHoiThoaiStore.Add(new thanh_vien_cuoc_tro_chuyen { cuoc_tro_chuyen_id = hoiThoai.Id, tai_khoan_id = a });
            ThanhVienHoiThoaiStore.Add(new thanh_vien_cuoc_tro_chuyen { cuoc_tro_chuyen_id = hoiThoai.Id, tai_khoan_id = b });
            User.UserId = a;
            var goi = await Service.BLBatDauAsync(
                new BatDauCuocGoiDto(hoiThoai.Id, Guid.CreateVersion7(), "thoai"), CancellationToken.None);
            User.UserId = b;
            await Service.BLNgheAsync(goi.id, new NgheCuocGoiDto(null), CancellationToken.None);
            return (a, b, goi.id);
        }

        public cuoc_goi Cuoc(Guid id) => CuocGoiStore.Find(id)!;

        public cuoc_goi_thanh_vien ThanhVien(Guid id, Guid tk) =>
            CuocGoiThanhVienStore.GetByCuocGoi(id).Single(t => t.tai_khoan_id == tk);

        public Task Gui(string loai, Guid phong, Guid? tk = null, DateTime? luc = null, string? khoa = null, byte[]? than = null) =>
            Webhook.BLXuLyAsync(KyWebhook(than ??= ThanSuKien(loai, phong, tk, luc), khoa), than, CancellationToken.None);

        public string KyWebhook(byte[] than, string? khoa = null) => Ky(than, khoa ?? BiMat, Time.Now.UtcDateTime);
    }

    /// <summary>HttpClient hết giờ: ném hủy dù token của người gọi chưa bị hủy.</summary>
    private static void HetGio(CancellationToken ct) => throw new TaskCanceledException("HttpClient hết giờ.", new TimeoutException());

    private static string B64(byte[] d) => Convert.ToBase64String(d).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    private static string Ky(byte[] than, string bimat, DateTime now)
    {
        var giay = new DateTimeOffset(now).ToUnixTimeSeconds();
        var dau = B64(Encoding.UTF8.GetBytes("""{"alg":"HS256","typ":"JWT"}"""));
        var payload = B64(Encoding.UTF8.GetBytes(
            $$"""{"iss":"{{Khoa}}","nbf":{{giay}},"exp":{{giay + 300}},"sha256":"{{Convert.ToBase64String(SHA256.HashData(than))}}"}"""));
        var chuKy = HMACSHA256.HashData(Encoding.UTF8.GetBytes(bimat), Encoding.ASCII.GetBytes($"{dau}.{payload}"));
        return $"{dau}.{payload}.{B64(chuKy)}";
    }

    private static byte[] ThanSuKien(string loai, Guid phong, Guid? tk, DateTime? luc)
    {
        var nguoi = tk is null ? string.Empty : $$""","participant":{"identity":"{{tk}}"}""";
        var gio = luc is null ? string.Empty : $$""","createdAt":"{{new DateTimeOffset(luc.Value).ToUnixTimeSeconds()}}" """;
        return Encoding.UTF8.GetBytes($$"""{"event":"{{loai}}","room":{"name":"{{phong}}"}{{nguoi}}{{gio}}}""");
    }

    // Webhook

    [Fact]
    public async Task Webhook_ChuKySaiHoacThieuThiTuChoi()
    {
        var f = new Fixture();
        var (_, b, id) = await f.DangNoiAsync();
        var than = ThanSuKien("participant_left", id, b, null);

        await Assert.ThrowsAsync<UnauthorizedException>(() => f.Webhook.BLXuLyAsync(null, than, CancellationToken.None));
        await Assert.ThrowsAsync<UnauthorizedException>(
            () => f.Webhook.BLXuLyAsync(f.KyWebhook(than, "bi-mat-khac-bi-mat-khac-bi-mat-ba"), than, CancellationToken.None));
        // Chữ ký đúng nhưng thân bị sửa sau khi ký.
        var kyDung = f.KyWebhook(than);
        await Assert.ThrowsAsync<UnauthorizedException>(
            () => f.Webhook.BLXuLyAsync(kyDung, ThanSuKien("room_finished", id, null, null), CancellationToken.None));
        Assert.Null(f.ThanhVien(id, b).mat_ket_noi_luc);
    }

    [Fact]
    public async Task Webhook_ParticipantLeftGhiMocDauTienKhiGuiTrungVaJoinedXoaMoc()
    {
        var f = new Fixture();
        var (_, b, id) = await f.DangNoiAsync();
        var luc1 = f.Time.Now.UtcDateTime.AddSeconds(-10);

        await f.Gui("participant_left", id, b, luc1);
        await f.Gui("participant_left", id, b, f.Time.Now.UtcDateTime);
        Assert.Equal(luc1, f.ThanhVien(id, b).mat_ket_noi_luc);
        Assert.Equal(TrangThaiCuocGoi.dang_goi, f.Cuoc(id).trang_thai);

        await f.Gui("participant_joined", id, b);
        await f.Gui("participant_joined", id, b);
        Assert.Null(f.ThanhVien(id, b).mat_ket_noi_luc);
        Assert.Empty(f.Phong.DaDuoi); // người đang ở trong cuộc nối lại thì không bị đuổi
    }

    [Fact]
    public async Task Webhook_ParticipantJoinedCuaNguoiKhongConTrongCuocBiDuoiLai()
    {
        var f = new Fixture();
        var (_, b, id) = await f.DangNoiAsync();
        var la = Guid.CreateVersion7();

        // Người lạ (token cũ của người đã bị chặn hay loại khỏi nhóm) nối vào phòng đang sống.
        await f.Gui("participant_joined", id, la);
        Assert.Equal([(id, la)], f.Phong.DaDuoi);

        // Người đã rời cuộc (đã_roi) nối lại bằng token cũ.
        await f.Service.BLXuLyMatKetNoiAsync(id, b, CancellationToken.None);
        Assert.Equal(TrangThaiCuocGoi.ket_thuc, f.Cuoc(id).trang_thai);
        await f.Gui("participant_joined", id, b);
        Assert.Contains((id, b), f.Phong.DaDuoi); // cuộc đã kết thúc: phòng không được sống lại

        // Phòng không thuộc cuộc gọi nào thì không đụng tới.
        var truoc = f.Phong.DaDuoi.Count;
        await f.Gui("participant_joined", Guid.CreateVersion7(), la);
        Assert.Equal(truoc, f.Phong.DaDuoi.Count);
    }

    [Fact]
    public async Task Webhook_LiveKitHetGioKhiDuoiNguoiLaThiKhongNemLoi()
    {
        var f = new Fixture();
        var (_, _, id) = await f.DangNoiAsync();
        f.Phong.KhiGoiHttp = HetGio;

        await f.Gui("participant_joined", id, Guid.CreateVersion7());

        Assert.Equal(TrangThaiCuocGoi.dang_goi, f.Cuoc(id).trang_thai);
    }

    [Fact]
    public async Task Webhook_SuKienDenSauKhiCuocGoiKetThucBiBoQua()
    {
        var f = new Fixture();
        var (a, b, id) = await f.DangNoiAsync();
        f.User.UserId = a;
        await f.Service.BLKetThucAsync(id, CancellationToken.None);

        await f.Gui("participant_left", id, b);
        await f.Gui("room_finished", id);
        await f.Gui("participant_joined", id, b);

        Assert.Null(f.ThanhVien(id, b).mat_ket_noi_luc);
        Assert.Equal(KetQuaCuocGoi.hoan_thanh, f.Cuoc(id).ket_qua);
        Assert.Single(f.TinNhanStore.All());
    }

    [Fact]
    public async Task Webhook_RoomFinishedKetThucCuocDangNoiMotLan()
    {
        var f = new Fixture();
        var (_, _, id) = await f.DangNoiAsync();

        await f.Gui("room_finished", id);
        await f.Gui("room_finished", id);

        Assert.Equal(TrangThaiCuocGoi.ket_thuc, f.Cuoc(id).trang_thai);
        Assert.Equal(KetQuaCuocGoi.hoan_thanh, f.Cuoc(id).ket_qua);
        Assert.Single(f.TinNhanStore.All());
    }

    [Fact]
    public async Task Webhook_SuKienKhongLienQuanHoacPhongLaBiBoQua()
    {
        var f = new Fixture();
        var (_, _, id) = await f.DangNoiAsync();

        await f.Gui("room_started", id);
        await f.Gui("participant_left", Guid.CreateVersion7(), Guid.CreateVersion7());
        var rac = Encoding.UTF8.GetBytes("{\"event\":\"room_finished\",\"room\":{\"name\":\"khong-phai-guid\"}}");
        await f.Gui("", Guid.Empty, than: rac);

        Assert.Equal(TrangThaiCuocGoi.dang_goi, f.Cuoc(id).trang_thai);
    }

    // Mất kết nối

    [Fact]
    public async Task MatKetNoi_QuaBaMuoiGiayThiKetThucCuocGoi()
    {
        var f = new Fixture();
        var (_, b, id) = await f.DangNoiAsync();
        await f.Gui("participant_left", id, b);

        f.Time.Now = f.Time.Now.AddSeconds(29);
        Assert.Equal(0, await f.DoiChieu.BLXuLyMatKetNoiAsync(CancellationToken.None));
        Assert.Equal(TrangThaiCuocGoi.dang_goi, f.Cuoc(id).trang_thai);

        f.Time.Now = f.Time.Now.AddSeconds(2);
        Assert.Equal(1, await f.DoiChieu.BLXuLyMatKetNoiAsync(CancellationToken.None));
        Assert.Equal(KetQuaCuocGoi.hoan_thanh, f.Cuoc(id).ket_qua);
        Assert.Contains(id, f.Phong.DaDong);
        Assert.Equal(TrangThaiThanhVienCuocGoi.da_roi, f.ThanhVien(id, b).trang_thai);
    }

    [Fact]
    public async Task MatKetNoi_NoiLaiTrongHanThiGiuCuocGoi()
    {
        var f = new Fixture();
        var (_, b, id) = await f.DangNoiAsync();
        await f.Gui("participant_left", id, b);
        f.Time.Now = f.Time.Now.AddSeconds(20);
        await f.Gui("participant_joined", id, b);

        f.Time.Now = f.Time.Now.AddSeconds(60);
        Assert.Equal(0, await f.DoiChieu.BLXuLyMatKetNoiAsync(CancellationToken.None));
        Assert.Equal(TrangThaiCuocGoi.dang_goi, f.Cuoc(id).trang_thai);
    }

    [Fact]
    public async Task MatKetNoi_WebhookLeftDenMuonSauKhiDaNoiLaiThiKhongKetThuc()
    {
        var f = new Fixture();
        var (_, b, id) = await f.DangNoiAsync();
        // Webhook đảo thứ tự: joined (lần nối lại) đến trước, left (lần cũ) đến sau; LiveKit cho thấy người đó đang ở phòng.
        await f.Gui("participant_joined", id, b);
        await f.Gui("participant_left", id, b);
        f.Phong.DungPhong(id, b);

        f.Time.Now = f.Time.Now.AddSeconds(31);
        Assert.Equal(0, await f.DoiChieu.BLXuLyMatKetNoiAsync(CancellationToken.None));
        Assert.Equal(TrangThaiCuocGoi.dang_goi, f.Cuoc(id).trang_thai);
        Assert.Null(f.ThanhVien(id, b).mat_ket_noi_luc);
    }

    [Fact]
    public async Task MatKetNoi_KhongHoiDuocLiveKitThiKhongKetThucSomVaGiuMoc()
    {
        var f = new Fixture();
        var (_, b, id) = await f.DangNoiAsync();
        await f.Gui("participant_left", id, b);
        f.Phong.LiveKitChet = true;

        f.Time.Now = f.Time.Now.AddSeconds(31);
        Assert.Equal(0, await f.DoiChieu.BLXuLyMatKetNoiAsync(CancellationToken.None));
        Assert.Equal(TrangThaiCuocGoi.dang_goi, f.Cuoc(id).trang_thai);
        Assert.NotNull(f.ThanhVien(id, b).mat_ket_noi_luc);

        f.Phong.LiveKitChet = false;
        Assert.Equal(1, await f.DoiChieu.BLXuLyMatKetNoiAsync(CancellationToken.None));
    }

    [Fact]
    public async Task MatKetNoi_LiveKitHetGioThiGiuMocVaThuLaiLuotSau()
    {
        var f = new Fixture();
        var (_, b, id) = await f.DangNoiAsync();
        await f.Gui("participant_left", id, b);
        f.Time.Now = f.Time.Now.AddSeconds(31);
        f.Phong.KhiGoiHttp = HetGio;

        Assert.Equal(0, await f.DoiChieu.BLXuLyMatKetNoiAsync(CancellationToken.None));

        Assert.Equal(TrangThaiCuocGoi.dang_goi, f.Cuoc(id).trang_thai);
        Assert.NotNull(f.ThanhVien(id, b).mat_ket_noi_luc);
    }

    // Đối chiếu phòng

    [Fact]
    public async Task DoiChieu_CuocDangNoiKhongConPhongThiDongSauThoiGianCho()
    {
        var f = new Fixture();
        var (_, _, id) = await f.DangNoiAsync();

        f.Time.Now = f.Time.Now.AddSeconds(30);
        Assert.Equal(0, await f.DoiChieu.BLDoiChieuPhongAsync(CancellationToken.None));
        Assert.Equal(TrangThaiCuocGoi.dang_goi, f.Cuoc(id).trang_thai);

        f.Time.Now = f.Time.Now.AddSeconds(31);
        Assert.Equal(1, await f.DoiChieu.BLDoiChieuPhongAsync(CancellationToken.None));
        Assert.Equal(KetQuaCuocGoi.hoan_thanh, f.Cuoc(id).ket_qua);
        Assert.Single(f.TinNhanStore.All(), t => t.cuoc_goi_id == id);
    }

    [Fact]
    public async Task DoiChieu_CuocCoPhongThiGiuNguyen()
    {
        var f = new Fixture();
        var (a, b, id) = await f.DangNoiAsync();
        f.Phong.DungPhong(id, a, b);

        f.Time.Now = f.Time.Now.AddMinutes(10);
        Assert.Equal(0, await f.DoiChieu.BLDoiChieuPhongAsync(CancellationToken.None));
        Assert.Equal(TrangThaiCuocGoi.dang_goi, f.Cuoc(id).trang_thai);
    }

    [Fact]
    public async Task DoiChieu_DongPhongCuaCuocDaKetThucVaBoQuaPhongLa()
    {
        var f = new Fixture();
        var (a, _, id) = await f.DangNoiAsync();
        f.User.UserId = a;
        await f.Service.BLKetThucAsync(id, CancellationToken.None);
        var laDong = Guid.CreateVersion7();
        f.Phong.DungPhong(id, a);
        f.Phong.DungPhong(laDong, a);
        var truoc = f.Phong.DaDong.Count;

        await f.DoiChieu.BLDoiChieuPhongAsync(CancellationToken.None);

        Assert.Equal(truoc + 1, f.Phong.DaDong.Count);
        Assert.DoesNotContain(laDong, f.Phong.DaDong);
        Assert.Equal([laDong], await f.Phong.LayDanhSachPhongAsync());
    }

    [Fact]
    public async Task LiveKitChet_DongCuocGoiVoiKetQuaLoiSauNhieuLanLienTiep()
    {
        var f = new Fixture();
        var (_, _, id) = await f.DangNoiAsync();
        f.Phong.LiveKitChet = true;

        Assert.Equal(0, await f.DoiChieu.BLDoiChieuPhongAsync(CancellationToken.None));
        Assert.Equal(0, await f.DoiChieu.BLDoiChieuPhongAsync(CancellationToken.None));
        Assert.Equal(TrangThaiCuocGoi.dang_goi, f.Cuoc(id).trang_thai);

        Assert.Equal(1, await f.DoiChieu.BLDoiChieuPhongAsync(CancellationToken.None));
        Assert.Equal(KetQuaCuocGoi.loi, f.Cuoc(id).ket_qua);
        Assert.Contains(f.TinNhanStore.All(), t => t.cuoc_goi_id == id && t.noi_dung == "Cuộc gọi bị lỗi");
    }

    [Fact]
    public async Task DoiChieu_HetGioKhiDongPhongLechThiVanDongPhongConLai()
    {
        var f = new Fixture();
        var cuoc1 = await f.DangNoiAsync();
        var cuoc2 = await f.DangNoiAsync();
        foreach (var (a, _, id) in new[] { cuoc1, cuoc2 })
        {
            f.User.UserId = a;
            await f.Service.BLKetThucAsync(id, CancellationToken.None);
            f.Phong.DungPhong(id, a);
        }

        var truoc = f.Phong.DaDong.Count;
        var lan = 0;
        f.Phong.KhiGoiHttp = ct =>
        {
            // Lần 1 là lấy danh sách phòng, lần 2 là đóng phòng lệch đầu tiên.
            if (++lan == 2)
            {
                HetGio(ct);
            }
        };

        await f.DoiChieu.BLDoiChieuPhongAsync(CancellationToken.None);

        Assert.Equal(truoc + 1, f.Phong.DaDong.Count);
    }

    [Fact]
    public async Task LiveKitHetGio_TinhLaLoiVaDongCuocGoiSauNhieuLanLienTiep()
    {
        var f = new Fixture();
        var (_, _, id) = await f.DangNoiAsync();
        f.Phong.KhiGoiHttp = HetGio;

        Assert.Equal(0, await f.DoiChieu.BLDoiChieuPhongAsync(CancellationToken.None));
        Assert.Equal(0, await f.DoiChieu.BLDoiChieuPhongAsync(CancellationToken.None));
        Assert.Equal(1, await f.DoiChieu.BLDoiChieuPhongAsync(CancellationToken.None));

        Assert.Equal(KetQuaCuocGoi.loi, f.Cuoc(id).ket_qua);
    }

    [Fact]
    public async Task DoiChieu_TatHostGiuaChungThiNemHuy()
    {
        var f = new Fixture();
        await f.DangNoiAsync();
        using var cts = new CancellationTokenSource();
        f.Phong.KhiGoiHttp = ct =>
        {
            cts.Cancel();
            ct.ThrowIfCancellationRequested();
        };

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => f.DoiChieu.BLDoiChieuPhongAsync(cts.Token));
    }

    [Fact]
    public async Task LiveKitChet_PhucHoiGiuaChungThiDemLaiTuDau()
    {
        var f = new Fixture();
        var (a, b, id) = await f.DangNoiAsync();
        f.Phong.DungPhong(id, a, b);
        f.Phong.LiveKitChet = true;
        await f.DoiChieu.BLDoiChieuPhongAsync(CancellationToken.None);
        await f.DoiChieu.BLDoiChieuPhongAsync(CancellationToken.None);
        f.Phong.LiveKitChet = false;
        await f.DoiChieu.BLDoiChieuPhongAsync(CancellationToken.None);
        f.Phong.LiveKitChet = true;
        await f.DoiChieu.BLDoiChieuPhongAsync(CancellationToken.None);
        await f.DoiChieu.BLDoiChieuPhongAsync(CancellationToken.None);

        Assert.Equal(TrangThaiCuocGoi.dang_goi, f.Cuoc(id).trang_thai);
    }

    // Chặn

    [Fact]
    public async Task Chan_DongCuocGoiVaDuoiNguoiBiChanKhoiPhong()
    {
        var f = new Fixture();
        var (a, b, id) = await f.DangNoiAsync();

        await f.Service.BLDongKhiChanAsync(a, b, CancellationToken.None);

        Assert.Equal(TrangThaiCuocGoi.ket_thuc, f.Cuoc(id).trang_thai);
        Assert.Contains((id, b), f.Phong.DaDuoi);
        Assert.Contains(id, f.Phong.DaDong);
    }

    [Fact]
    public async Task Chan_LiveKitHetGioVanDongCuocGoi()
    {
        var f = new Fixture();
        var (a, b, id) = await f.DangNoiAsync();
        f.Phong.KhiGoiHttp = HetGio;

        await f.Service.BLDongKhiChanAsync(a, b, CancellationToken.None);

        Assert.Equal(TrangThaiCuocGoi.ket_thuc, f.Cuoc(id).trang_thai);
    }

    [Fact]
    public async Task Chan_KhongCoCuocGiuaHaiNguoiThiKhongLamGiVaCuocKhacGiuNguyen()
    {
        var f = new Fixture();
        await f.Service.BLDongKhiChanAsync(Guid.CreateVersion7(), Guid.CreateVersion7(), CancellationToken.None);
        Assert.Empty(f.Phong.DaDuoi);

        var (a, b, id) = await f.DangNoiAsync();
        var khac = await f.DangNoiAsync();
        await f.Service.BLDongKhiChanAsync(khac.A, khac.B, CancellationToken.None);
        Assert.Equal(TrangThaiCuocGoi.dang_goi, f.Cuoc(id).trang_thai);
        _ = (a, b);
    }
}
