using GymBase.BLBiz.BLNguoiDung;
using GymBase.Base.Auth;
using GymBase.Base.Crud;
using GymBase.Base.Exceptions;
using GymBase.BLBiz;
using GymBase.BLBiz.BLCuocGoi;
using GymBase.BLBiz.BLNhanTin;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.CuocGoi;
using GymBase.ModuleContracts.Realtime;
using GymBase.TestDoubles;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit;

namespace GymBase.UnitTests.Biz;

/// <summary>Cuộc gọi 1-1 qua <see cref="CuocGoiService"/> trên repository trong bộ nhớ, cổng phòng gọi giả và đồng hồ giả.</summary>
public sealed class CuocGoiServiceTests
{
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

    /// <summary>Giả lập rollback của MySQL: hành động ném lỗi thì khôi phục bảng cuoc_goi như trước transaction.</summary>
    private sealed class GiaoDichHoanTac(InMemoryStore<cuoc_goi> store) : IGiaoDich
    {
        public Task ExecuteAsync(Func<CancellationToken, Task> hanhDong, CancellationToken cancellationToken = default) =>
            ExecuteAsync(async ct => { await hanhDong(ct); return true; }, cancellationToken);

        public Task<T> ExecuteKhoaTaiKhoanAsync<T>(
            IReadOnlyCollection<Guid> taiKhoanIds,
            Func<CancellationToken, Task<T>> hanhDong,
            CancellationToken cancellationToken = default) =>
            ExecuteAsync(hanhDong, cancellationToken);

        public async Task<T> ExecuteAsync<T>(Func<CancellationToken, Task<T>> hanhDong, CancellationToken cancellationToken = default)
        {
            var khoiPhuc = store.Chup();
            try
            {
                return await hanhDong(cancellationToken);
            }
            catch
            {
                khoiPhuc();
                throw;
            }
        }
    }

    private sealed class Fixture
    {
        public DongHo Time { get; } = new(new DateTimeOffset(2026, 12, 10, 8, 0, 0, TimeSpan.Zero));
        public NguoiDung User { get; } = new();
        public FakePhongGoi Phong { get; } = new();
        public FakeRealtimePublisher Realtime { get; } = new();
        public FakeChuongGoi Chuong { get; } = new();
        public ThongBaoTaoGhiLai ThongBao { get; } = new();
        public InMemoryHoSoNguoiDungStore HoSoStore { get; } = new();
        public FakeTaiKhoanHoTen HoTen { get; } = new();
        public InMemoryStore<cuoc_tro_chuyen> HoiThoaiStore { get; } = new();
        public InMemoryThanhVienHoiThoaiStore ThanhVienHoiThoaiStore { get; } = new();
        public InMemoryStore<tin_nhan> TinNhanStore { get; } = new();
        public InMemoryStore<cuoc_goi> CuocGoiStore { get; } = new();
        public InMemoryStore<lo_trinh> LoTrinhStore { get; } = new();
        public InMemoryCuocGoiThanhVienStore CuocGoiThanhVienStore { get; } = new();
        public InMemoryChanTaiKhoanStore ChanStore { get; } = new();
        public CuocGoiService Service { get; }

        public Fixture(int gioiHan = 5)
        {
            var hoiThoai = new InMemoryCuocTroChuyenRepository(HoiThoaiStore, ThanhVienHoiThoaiStore);
            var tinNhan = new InMemoryTinNhanRepository(TinNhanStore, ThanhVienHoiThoaiStore);
            var loTrinhs = new InMemoryLoTrinhRepository(
                LoTrinhStore, new InMemoryStore<lich_nhiem_vu>(), new InMemoryStore<lo_trinh_thanh_vien>(), new InMemoryStore<nhat_ky_hoat_dong>(),
                new InMemoryStore<lo_trinh_nhap>(), new GiaLapSuCo());
            Service = new CuocGoiService(
                new InMemoryCuocGoiRepository(CuocGoiStore, CuocGoiThanhVienStore),
                hoiThoai,
                loTrinhs,
                new InMemoryChanTaiKhoanRepository(ChanStore),
                Phong,
                Chuong,
                Realtime,
                new TenNguoiDungService(new InMemoryHoSoNguoiDungRepository(HoSoStore, new InMemoryChiSoCoTheStore()), HoTen),
                new TinNhanCuocGoiService(hoiThoai, tinNhan, loTrinhs, Realtime, ThongBao, NullLogger<TinNhanCuocGoiService>.Instance),
                new GiaoDichHoanTac(CuocGoiStore),
                User,
                Time,
                Options.Create(new CuocGoiOptions { GioiHanGoiMoiCuaSo = gioiHan }),
                NullLogger<CuocGoiService>.Instance);
        }

        /// <summary>Chat 1-1 đã chấp nhận giữa hai người mới.</summary>
        public (Guid A, Guid B, Guid HoiThoaiId) SeedChat(TrangThaiHoiThoai trangThai = TrangThaiHoiThoai.da_chap_nhan) =>
            SeedChatGiua(Guid.CreateVersion7(), Guid.CreateVersion7(), trangThai);

        public (Guid A, Guid B, Guid HoiThoaiId) SeedChatGiua(Guid a, Guid b, TrangThaiHoiThoai trangThai = TrangThaiHoiThoai.da_chap_nhan)
        {
            var hoiThoai = new cuoc_tro_chuyen
            {
                Id = Guid.CreateVersion7(),
                loai_cuoc_tro_chuyen = LoaiCuocTroChuyen.truc_tiep,
                ma_hoi_thoai_doi = $"{a}|{b}",
                trang_thai_hoi_thoai = trangThai,
                nguoi_khoi_tao_id = a,
            };
            HoiThoaiStore.TryAdd(hoiThoai);
            ThanhVienHoiThoaiStore.Add(new thanh_vien_cuoc_tro_chuyen { cuoc_tro_chuyen_id = hoiThoai.Id, tai_khoan_id = a });
            ThanhVienHoiThoaiStore.Add(new thanh_vien_cuoc_tro_chuyen { cuoc_tro_chuyen_id = hoiThoai.Id, tai_khoan_id = b });
            return (a, b, hoiThoai.Id);
        }

        public Task<CuocGoiDto> Goi(Guid nguoiGoi, Guid hoiThoaiId, LoaiCuocGoi loai = LoaiCuocGoi.thoai)
        {
            User.UserId = nguoiGoi;
            return Service.BLBatDauAsync(new BatDauCuocGoiDto(hoiThoaiId, Guid.CreateVersion7(), loai.ToString()), CancellationToken.None);
        }

        public Task<CuocGoiDto> Nghe(Guid nguoi, Guid cuocGoiId, Guid? thietBiId = null)
        {
            User.UserId = nguoi;
            return Service.BLNgheAsync(cuocGoiId, new NgheCuocGoiDto(thietBiId), CancellationToken.None);
        }

        public Task<CuocGoiDto> TuChoi(Guid nguoi, Guid cuocGoiId)
        {
            User.UserId = nguoi;
            return Service.BLTuChoiAsync(cuocGoiId, CancellationToken.None);
        }

        public Task<CuocGoiDto> KetThuc(Guid nguoi, Guid cuocGoiId)
        {
            User.UserId = nguoi;
            return Service.BLKetThucAsync(cuocGoiId, CancellationToken.None);
        }

        public IReadOnlyList<tin_nhan> DongChat(Guid hoiThoaiId) =>
            TinNhanStore.All().Where(t => t.cuoc_tro_chuyen_id == hoiThoaiId).OrderBy(t => t.thu_tu).ToList();
    }

    [Fact]
    public async Task BatDau_DoChuongVaCapTokenChiChoDungMotPhongHanNgan()
    {
        var f = new Fixture();
        var (a, _, hoiThoai) = f.SeedChat();

        var cuocGoi = await f.Goi(a, hoiThoai, LoaiCuocGoi.video);

        Assert.Equal(nameof(TrangThaiCuocGoi.do_chuong), cuocGoi.trang_thai);
        Assert.True(cuocGoi.la_nguoi_goi);
        Assert.NotNull(cuocGoi.phong);
        var token = Assert.Single(f.Phong.DaCap);
        Assert.Equal(new TokenDaCap(cuocGoi.id, a, TimeSpan.FromMinutes(5)), token);
        Assert.Equal(cuocGoi.ngay_tao.AddSeconds(30), cuocGoi.ngay_het_han);
    }

    [Fact]
    public async Task BatDau_BamGoiLaiCungMaClient_TraCuocDaTaoKhongTaoThem()
    {
        var f = new Fixture();
        var (a, _, hoiThoai) = f.SeedChat();
        f.User.UserId = a;
        var dto = new BatDauCuocGoiDto(hoiThoai, Guid.CreateVersion7(), nameof(LoaiCuocGoi.thoai));

        var lan1 = await f.Service.BLBatDauAsync(dto, CancellationToken.None);
        var lan2 = await f.Service.BLBatDauAsync(dto, CancellationToken.None);

        Assert.Equal(lan1.id, lan2.id);
        Assert.Single(f.CuocGoiStore.All());
    }

    [Fact]
    public async Task BatDau_ChuaTroChuyenBinhThuongHoacBiChan_BiTuChoi()
    {
        var f = new Fixture();
        var (a, b, cho) = f.SeedChat(TrangThaiHoiThoai.dang_cho);
        await Assert.ThrowsAsync<BusinessRuleException>(() => f.Goi(a, cho));

        var (a2, b2, chinh) = f.SeedChat();
        f.ChanStore.Add(b2, a2, f.Time.GetUtcNow().UtcDateTime);
        await Assert.ThrowsAsync<ForbiddenException>(() => f.Goi(a2, chinh));

        var nguoiLa = Guid.CreateVersion7();
        await Assert.ThrowsAsync<ForbiddenException>(() => f.Goi(nguoiLa, chinh));
        Assert.Empty(f.CuocGoiStore.All());
        _ = b;
    }

    [Fact]
    public async Task BatDau_LoaiKhongHopLe_BiTuChoi()
    {
        var f = new Fixture();
        var (a, _, hoiThoai) = f.SeedChat();
        f.User.UserId = a;

        await Assert.ThrowsAsync<ValidationFailedException>(() => f.Service.BLBatDauAsync(
            new BatDauCuocGoiDto(hoiThoai, Guid.CreateVersion7(), "hologram"), CancellationToken.None));
    }

    [Fact]
    public async Task Nghe_NguoiNhanVaoPhongCuocGoiDangGoi()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var goi = await f.Goi(a, hoiThoai);

        var nghe = await f.Nghe(b, goi.id);

        Assert.Equal(nameof(TrangThaiCuocGoi.dang_goi), nghe.trang_thai);
        Assert.NotNull(nghe.ngay_bat_dau);
        Assert.False(nghe.la_nguoi_goi);
        Assert.Contains(f.Phong.DaCap, t => t.PhongId == goi.id && t.TaiKhoanId == b);
    }

    [Fact]
    public async Task Nghe_NguoiGoiKhongTuNgheDuoc_NguoiNgoaiBiTuChoi()
    {
        var f = new Fixture();
        var (a, _, hoiThoai) = f.SeedChat();
        var goi = await f.Goi(a, hoiThoai);

        await Assert.ThrowsAsync<BusinessRuleException>(() => f.Nghe(a, goi.id));
        await Assert.ThrowsAsync<ForbiddenException>(() => f.Nghe(Guid.CreateVersion7(), goi.id));
    }

    [Fact]
    public async Task Nghe_HaiMayCungBam_MotBenThang()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var goi = await f.Goi(a, hoiThoai);
        f.User.UserId = b;

        var ketQua = await Task.WhenAll(
            Thu(() => f.Service.BLNgheAsync(goi.id, new NgheCuocGoiDto(Guid.CreateVersion7()), CancellationToken.None)),
            Thu(() => f.Service.BLNgheAsync(goi.id, new NgheCuocGoiDto(Guid.CreateVersion7()), CancellationToken.None)));

        Assert.Single(ketQua, r => r.Loi is null);
        var thua = Assert.Single(ketQua, r => r.Loi is not null);
        Assert.Equal(BizErrorCodes.CallStateConflict, Assert.IsType<ConflictException>(thua.Loi).Code);
    }

    [Fact]
    public async Task Nghe_CungThietBiBamLai_TraLaiTokenKhongLoi()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var goi = await f.Goi(a, hoiThoai);
        var thietBi = Guid.CreateVersion7();

        await f.Nghe(b, goi.id, thietBi);
        var lai = await f.Nghe(b, goi.id, thietBi);

        Assert.Equal(nameof(TrangThaiCuocGoi.dang_goi), lai.trang_thai);
        await Assert.ThrowsAsync<ConflictException>(() => f.Nghe(b, goi.id, Guid.CreateVersion7()));
    }

    [Fact]
    public async Task Nghe_NguoiNhanDangOCuocGoiKhac_BaoBanVaCuocGoiVanDoChuong()
    {
        var f = new Fixture();
        var (a, b, chatAB) = f.SeedChat();
        var goi = await f.Goi(a, chatAB);
        // B đã ở (da_vao) trong một cuộc gọi khác, ví dụ vào từ máy khác lúc cuộc gọi của A đang đổ chuông.
        var khac = new cuoc_goi
        {
            cuoc_tro_chuyen_id = Guid.CreateVersion7(),
            nguoi_goi_id = Guid.CreateVersion7(),
            ma_client = Guid.CreateVersion7(),
            trang_thai = TrangThaiCuocGoi.dang_goi,
        };
        f.CuocGoiStore.TryAdd(khac);
        f.CuocGoiThanhVienStore.Add(new cuoc_goi_thanh_vien { cuoc_goi_id = khac.Id, tai_khoan_id = b, trang_thai = TrangThaiThanhVienCuocGoi.da_vao });

        var loi = await Assert.ThrowsAsync<ConflictException>(() => f.Nghe(b, goi.id));

        Assert.Equal(BizErrorCodes.CallBusy, loi.Code);
        f.User.UserId = b;
        Assert.Equal(nameof(TrangThaiCuocGoi.do_chuong), (await f.Service.BLXemAsync(goi.id, CancellationToken.None)).trang_thai);
    }

    [Fact]
    public async Task TuChoi_KetThucVoiTuChoiVaGhiDongVaoKhungChat()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var goi = await f.Goi(a, hoiThoai);

        var ketQua = await f.TuChoi(b, goi.id);

        Assert.Equal(nameof(TrangThaiCuocGoi.ket_thuc), ketQua.trang_thai);
        Assert.Equal(nameof(KetQuaCuocGoi.tu_choi), ketQua.ket_qua);
        var dong = Assert.Single(f.DongChat(hoiThoai));
        Assert.Equal(LoaiTinNhan.cuoc_goi, dong.loai_tin_nhan);
        Assert.Equal(goi.id, dong.cuoc_goi_id);
        Assert.Equal("Cuộc gọi bị từ chối", dong.noi_dung);
        Assert.Contains(goi.id, f.Phong.DaDong);
        await Assert.ThrowsAsync<BusinessRuleException>(() => f.TuChoi(a, goi.id));
    }

    [Fact]
    public async Task KetThuc_NguoiGoiTatKhiDoChuong_LaHuy()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var goi = await f.Goi(a, hoiThoai);

        var ketQua = await f.KetThuc(a, goi.id);

        Assert.Equal(nameof(KetQuaCuocGoi.huy), ketQua.ket_qua);
        Assert.Equal("Cuộc gọi đã hủy", Assert.Single(f.DongChat(hoiThoai)).noi_dung);
        var loi = await Assert.ThrowsAsync<ConflictException>(() => f.Nghe(b, goi.id));
        Assert.Equal(BizErrorCodes.CallStateConflict, loi.Code);
        // Gọi lại ket-thuc là an toàn, không ghi thêm dòng.
        await f.KetThuc(a, goi.id);
        Assert.Single(f.DongChat(hoiThoai));
    }

    [Fact]
    public async Task KetThuc_NguoiNhanTatKhiDoChuong_PhaiDungTuChoi()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var goi = await f.Goi(a, hoiThoai);

        await Assert.ThrowsAsync<BusinessRuleException>(() => f.KetThuc(b, goi.id));
    }

    [Fact]
    public async Task KetThuc_DangNoiChuyen_HoanThanhVaDongChatGhiThoiLuong()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var goi = await f.Goi(a, hoiThoai, LoaiCuocGoi.video);
        await f.Nghe(b, goi.id);
        f.Time.Now = f.Time.Now.AddMinutes(5).AddSeconds(20);

        var ketQua = await f.KetThuc(b, goi.id);

        Assert.Equal(nameof(KetQuaCuocGoi.hoan_thanh), ketQua.ket_qua);
        Assert.Equal("Cuộc gọi video 5 phút", Assert.Single(f.DongChat(hoiThoai)).noi_dung);
        // Cả hai thoát khỏi cuộc gọi nên gọi mới được ngay.
        var moi = await f.Goi(b, hoiThoai);
        Assert.Equal(nameof(TrangThaiCuocGoi.do_chuong), moi.trang_thai);
    }

    [Fact]
    public async Task KetThuc_LiveKitHetGio_VanTraKetQuaDaKetThuc()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var goi = await f.Goi(a, hoiThoai);
        await f.Nghe(b, goi.id);
        f.Phong.KhiGoiHttp = _ => throw new TaskCanceledException("HttpClient hết giờ.", new TimeoutException());

        var ketQua = await f.KetThuc(a, goi.id);

        Assert.Equal(nameof(TrangThaiCuocGoi.ket_thuc), ketQua.trang_thai);
        Assert.Equal(nameof(KetQuaCuocGoi.hoan_thanh), ketQua.ket_qua);
        Assert.Single(f.DongChat(hoiThoai));
    }

    [Fact]
    public async Task KetThuc_NguoiGoiHuyLucDangDongPhong_NemHuyVaCuocGoiVanKetThuc()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var goi = await f.Goi(a, hoiThoai);
        await f.Nghe(b, goi.id);
        using var cts = new CancellationTokenSource();
        f.Phong.KhiGoiHttp = ct =>
        {
            cts.Cancel();
            ct.ThrowIfCancellationRequested();
        };
        f.User.UserId = a;

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => f.Service.BLKetThucAsync(goi.id, cts.Token));

        Assert.Equal(TrangThaiCuocGoi.ket_thuc, f.CuocGoiStore.Find(goi.id)!.trang_thai);
    }

    [Fact]
    public async Task KetThuc_PhatDongCuocGoiChoCaHaiNguoi()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var goi = await f.Goi(a, hoiThoai);

        await f.TuChoi(b, goi.id);

        var phat = f.Realtime.DaPhat.Where(s => s.SuKien == SuKienRealtime.TinNhanMoi).Select(s => s.TaiKhoanId).ToHashSet();
        Assert.Equal(new[] { a, b }.ToHashSet(), phat);
    }

    [Fact]
    public async Task BatDau_NguoiNhanBan_GhiCuocGoiBanKhongCoPhong()
    {
        var f = new Fixture();
        var (a, b, chatAB) = f.SeedChat();
        var (_, c, chatBC) = f.SeedChatGiua(b, Guid.CreateVersion7());
        var cuocGoiCuaC = await f.Goi(c, chatBC);
        await f.Nghe(b, cuocGoiCuaC.id);
        var soTokenTruoc = f.Phong.DaCap.Count;

        var goi = await f.Goi(a, chatAB);

        Assert.Equal(nameof(TrangThaiCuocGoi.ket_thuc), goi.trang_thai);
        Assert.Equal(nameof(KetQuaCuocGoi.ban), goi.ket_qua);
        Assert.Null(goi.phong);
        Assert.Equal(soTokenTruoc, f.Phong.DaCap.Count);
        Assert.Equal("Máy bận", Assert.Single(f.DongChat(chatAB)).noi_dung);
    }

    [Fact]
    public async Task BatDau_HaiNguoiGoiNhauCungLuc_ThanhMotCuocGoi()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var goiCuaA = await f.Goi(a, hoiThoai);

        var goiCuaB = await f.Goi(b, hoiThoai);

        Assert.Equal(goiCuaA.id, goiCuaB.id);
        Assert.Equal(nameof(TrangThaiCuocGoi.dang_goi), goiCuaB.trang_thai);
        Assert.NotNull(goiCuaB.phong);
        Assert.Single(f.CuocGoiStore.All());
    }

    [Fact]
    public async Task XuLyQuaHan_HetBaMuoiGiayKhongAiNghe_ThanhCuocGoiNho()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var goi = await f.Goi(a, hoiThoai);

        f.Time.Now = f.Time.Now.AddSeconds(29);
        Assert.Equal(0, await f.Service.BLXuLyQuaHanAsync(CancellationToken.None));

        f.Time.Now = f.Time.Now.AddSeconds(1);
        Assert.Equal(1, await f.Service.BLXuLyQuaHanAsync(CancellationToken.None));

        f.User.UserId = b;
        var sau = await f.Service.BLXemAsync(goi.id, CancellationToken.None);
        Assert.Equal(nameof(KetQuaCuocGoi.nho), sau.ket_qua);
        Assert.Equal("Cuộc gọi nhỡ", Assert.Single(f.DongChat(hoiThoai)).noi_dung);
        Assert.Equal(0, await f.Service.BLXuLyQuaHanAsync(CancellationToken.None));
        Assert.Single(f.DongChat(hoiThoai));
        await Assert.ThrowsAsync<ConflictException>(() => f.Nghe(b, goi.id));
    }

    [Fact]
    public async Task BatDau_BenKiaDoChuongDaQuaHanMaWorkerChuaChay_DongThanhNhoRoiGoiMoi()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var cu = await f.Goi(a, hoiThoai);
        f.Time.Now = f.Time.Now.AddSeconds(31);

        var moi = await f.Goi(b, hoiThoai);

        Assert.NotEqual(cu.id, moi.id);
        Assert.Equal(nameof(TrangThaiCuocGoi.do_chuong), moi.trang_thai);
        Assert.Equal("Cuộc gọi nhỡ", Assert.Single(f.DongChat(hoiThoai)).noi_dung);
    }

    [Fact]
    public async Task XuLyQuaHan_CuocGoiDaDuocNghe_KhongBiDongLai()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var goi = await f.Goi(a, hoiThoai);
        await f.Nghe(b, goi.id);
        f.Time.Now = f.Time.Now.AddSeconds(60);

        Assert.Equal(0, await f.Service.BLXuLyQuaHanAsync(CancellationToken.None));

        f.User.UserId = a;
        Assert.Equal(nameof(TrangThaiCuocGoi.dang_goi), (await f.Service.BLXemAsync(goi.id, CancellationToken.None)).trang_thai);
    }

    [Fact]
    public async Task Nghe_SauKhiHetHanDoChuongTruocKhiWorkerChay_BiTuChoi()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var goi = await f.Goi(a, hoiThoai);
        f.Time.Now = f.Time.Now.AddSeconds(31);

        await Assert.ThrowsAsync<ConflictException>(() => f.Nghe(b, goi.id));
    }

    [Fact]
    public async Task BatDau_QuaGioiHanTheoTaiKhoan_Bi429()
    {
        var f = new Fixture(gioiHan: 3);
        var (a, _, hoiThoai) = f.SeedChat();
        for (var i = 0; i < 3; i++)
        {
            var goi = await f.Goi(a, hoiThoai);
            await f.KetThuc(a, goi.id);
        }

        var loi = await Assert.ThrowsAsync<TooManyRequestsException>(() => f.Goi(a, hoiThoai));
        Assert.Equal(BizErrorCodes.CallRateLimited, loi.Code);

        f.Time.Now = f.Time.Now.AddSeconds(61);
        Assert.Equal(nameof(TrangThaiCuocGoi.do_chuong), (await f.Goi(a, hoiThoai)).trang_thai);
    }

    private static IEnumerable<SuKienDaPhat> Loc(Fixture f, string suKien, Guid nguoi) =>
        f.Realtime.DaPhat.Where(e => e.SuKien == suKien && e.TaiKhoanId == nguoi);

    [Fact]
    public async Task BatDau_NguoiGoiChuaLapHoSo_DoChuongBangHoTenTaiKhoan()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        f.HoTen.HoTens[a] = "Lê Văn Cường";

        await f.Goi(a, hoiThoai, LoaiCuocGoi.video);

        var den = Assert.IsType<CuocGoiDenDto>(Assert.Single(Loc(f, SuKienRealtime.CuocGoiDen, b)).DuLieu);
        Assert.Equal("Lê Văn Cường", den.ten_nguoi_goi);
        Assert.Equal("Lê Văn Cường", Assert.Single(f.Chuong.DaDoChuong).TenNguoiGoi);
    }

    [Fact]
    public async Task BatDau_DoChuongNguoiNhan_PhatSuKienVaPushUuTienCaoMotLan()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        f.HoSoStore.Set(new ho_so_nguoi_dung { tai_khoan_id = a, ten_hien_thi = "An", loai_nguoi_dung = LoaiNguoiDung.hoc_vien });

        var goi = await f.Goi(a, hoiThoai, LoaiCuocGoi.video);

        var den = Assert.IsType<CuocGoiDenDto>(Assert.Single(Loc(f, SuKienRealtime.CuocGoiDen, b)).DuLieu);
        Assert.Equal((goi.id, a, "An", "video", goi.ngay_het_han), (den.cuoc_goi_id, den.nguoi_goi_id, den.ten_nguoi_goi, den.loai, den.ngay_het_han));
        Assert.Empty(Loc(f, SuKienRealtime.CuocGoiDen, a));
        var push = Assert.Single(f.Chuong.DaDoChuong);
        Assert.Equal(new ChuongGoiDen(b, goi.id, a, "An", "video", goi.ngay_het_han), push);
    }

    [Fact]
    public async Task BatDau_BamGoiLaiCungMa_KhongDoChuongLanHai()
    {
        var f = new Fixture();
        var (a, _, hoiThoai) = f.SeedChat();
        f.User.UserId = a;
        var dto = new BatDauCuocGoiDto(hoiThoai, Guid.CreateVersion7(), nameof(LoaiCuocGoi.thoai));

        await f.Service.BLBatDauAsync(dto, CancellationToken.None);
        await f.Service.BLBatDauAsync(dto, CancellationToken.None);

        Assert.Single(f.Chuong.DaDoChuong);
    }

    [Fact]
    public async Task BatDau_NguoiNhanBan_KhongDoChuong()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var c = Guid.CreateVersion7();
        var (_, _, hoiThoaiKhac) = f.SeedChatGiua(c, b);
        await f.Goi(c, hoiThoaiKhac);
        var truoc = f.Chuong.DaDoChuong.Count;

        var ban = await f.Goi(a, hoiThoai);

        Assert.Equal(nameof(KetQuaCuocGoi.ban), ban.ket_qua);
        Assert.Equal(truoc, f.Chuong.DaDoChuong.Count);
        Assert.DoesNotContain(Loc(f, SuKienRealtime.CuocGoiDen, b), e => ((CuocGoiDenDto)e.DuLieu).cuoc_goi_id == ban.id);
    }

    [Fact]
    public async Task BatDau_FcmHong_VanTaoCuocGoiVaPhatSuKien()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        f.Chuong.Hong = true;

        var goi = await f.Goi(a, hoiThoai);

        Assert.Equal(nameof(TrangThaiCuocGoi.do_chuong), goi.trang_thai);
        Assert.Single(Loc(f, SuKienRealtime.CuocGoiDen, b));
    }

    [Fact]
    public async Task Nghe_PhatThayDoiChoCaHaiVaTatChuongCacMayNguoiNhan()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var goi = await f.Goi(a, hoiThoai);

        await f.Nghe(b, goi.id);

        foreach (var nguoi in new[] { a, b })
        {
            var tc = Assert.IsType<CuocGoiThayDoiDto>(Assert.Single(Loc(f, SuKienRealtime.CuocGoiThayDoi, nguoi)).DuLieu);
            Assert.Equal((goi.id, nameof(TrangThaiCuocGoi.dang_goi), null), (tc.cuoc_goi_id, tc.trang_thai, tc.ket_qua));
        }

        Assert.Equal(new TatChuongDaGui(b, goi.id, nameof(TrangThaiCuocGoi.dang_goi), null), Assert.Single(f.Chuong.DaTatChuong));
    }

    [Fact]
    public async Task Nghe_KemMaThietBi_TinTatChuongBoQuaChinMayVuaNghe()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var goi = await f.Goi(a, hoiThoai);
        f.User.UserId = b;

        await f.Service.BLNgheAsync(goi.id, new NgheCuocGoiDto(null, "may-b"), CancellationToken.None);

        Assert.Equal([(goi.id, (string?)"may-b")], f.Chuong.BoQuaKhiTatChuong);
    }

    [Fact]
    public async Task NgheThua_KhongPhatThayDoiThem()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var goi = await f.Goi(a, hoiThoai);
        await f.Nghe(b, goi.id);

        await Assert.ThrowsAsync<ConflictException>(() => f.Nghe(b, goi.id, Guid.CreateVersion7()));

        Assert.Single(Loc(f, SuKienRealtime.CuocGoiThayDoi, b));
        Assert.Single(f.Chuong.DaTatChuong);
    }

    [Fact]
    public async Task TuChoiVaHuy_TatChuongVoiKetQuaTuongUng()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var goi1 = await f.Goi(a, hoiThoai);
        await f.TuChoi(b, goi1.id);
        var goi2 = await f.Goi(a, hoiThoai);
        await f.KetThuc(a, goi2.id);

        Assert.Equal(
            [new TatChuongDaGui(b, goi1.id, nameof(TrangThaiCuocGoi.ket_thuc), nameof(KetQuaCuocGoi.tu_choi)),
             new TatChuongDaGui(b, goi2.id, nameof(TrangThaiCuocGoi.ket_thuc), nameof(KetQuaCuocGoi.huy))],
            f.Chuong.DaTatChuong);
        Assert.Equal(2, Loc(f, SuKienRealtime.CuocGoiThayDoi, a).Count());
    }

    [Fact]
    public async Task XuLyQuaHan_TatChuongVoiKetQuaNho()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var goi = await f.Goi(a, hoiThoai);
        f.Time.Now = f.Time.Now.AddSeconds(30);

        await f.Service.BLXuLyQuaHanAsync(CancellationToken.None);

        Assert.Equal(new TatChuongDaGui(b, goi.id, nameof(TrangThaiCuocGoi.ket_thuc), nameof(KetQuaCuocGoi.nho)), Assert.Single(f.Chuong.DaTatChuong));
        Assert.Single(Loc(f, SuKienRealtime.CuocGoiThayDoi, a));
    }

    [Fact]
    public async Task XuLyQuaHan_BaoCuocGoiNhoMotLanChoNguoiNhan_MoDungKhungChat()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        f.HoSoStore.Set(new ho_so_nguoi_dung { tai_khoan_id = a, ten_hien_thi = "An" });
        var goi = await f.Goi(a, hoiThoai, LoaiCuocGoi.video);
        f.Time.Now = f.Time.Now.AddSeconds(30);

        await f.Service.BLXuLyQuaHanAsync(CancellationToken.None);
        await f.Service.BLXuLyQuaHanAsync(CancellationToken.None);

        var bao = Assert.Single(f.ThongBao.DaTao);
        Assert.Equal(
            (b, "tin_nhan", "An", "Cuộc gọi video nhỡ", "tin_nhan", (Guid?)hoiThoai, $"cuoc_goi_nho:{goi.id}"),
            (bao.TaiKhoanId, bao.LoaiThongBao, bao.TieuDe, bao.NoiDung, bao.LoaiDoiTuong, bao.DoiTuongId, bao.MaChongTrung));
    }

    [Fact]
    public async Task XuLyQuaHan_KhongTaoDuocThongBao_CuocGoiVanThanhNho()
    {
        var f = new Fixture();
        var (a, _, hoiThoai) = f.SeedChat();
        await f.Goi(a, hoiThoai);
        f.ThongBao.Hong = true;
        f.Time.Now = f.Time.Now.AddSeconds(30);

        Assert.Equal(1, await f.Service.BLXuLyQuaHanAsync(CancellationToken.None));
        Assert.Equal("Cuộc gọi nhỡ", Assert.Single(f.DongChat(hoiThoai)).noi_dung);
    }

    [Fact]
    public async Task TuChoiHoacNguoiGoiHuy_KhongBaoCuocGoiNho()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        await f.TuChoi(b, (await f.Goi(a, hoiThoai)).id);
        await f.KetThuc(a, (await f.Goi(a, hoiThoai)).id);

        Assert.Empty(f.ThongBao.DaTao);
    }

    [Fact]
    public async Task BatDau_CuocCuQuaHanChuaDong_BaoNhoChoCuocCu()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var cu = await f.Goi(a, hoiThoai);
        f.Time.Now = f.Time.Now.AddSeconds(31);

        var moi = await f.Goi(b, hoiThoai);

        Assert.Contains(f.Chuong.DaTatChuong, t => t.CuocGoiId == cu.id && t.KetQua == nameof(KetQuaCuocGoi.nho));
        Assert.Contains(f.Chuong.DaDoChuong, c => c.CuocGoiId == moi.id && c.NguoiNhanId == a);
    }

    [Fact]
    public async Task BatDau_GopVaoCuocBenKiaDangGoi_BaoDangGoiKhongDoChuongThem()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var goiCuaA = await f.Goi(a, hoiThoai);
        var truoc = f.Chuong.DaDoChuong.Count;

        var goiCuaB = await f.Goi(b, hoiThoai);

        Assert.Equal(goiCuaA.id, goiCuaB.id);
        Assert.Equal(truoc, f.Chuong.DaDoChuong.Count);
        Assert.Contains(f.Chuong.DaTatChuong, t => t.NguoiNhanId == b && t.TrangThai == nameof(TrangThaiCuocGoi.dang_goi));
        Assert.Single(Loc(f, SuKienRealtime.CuocGoiThayDoi, a));
    }

    [Fact]
    public async Task KetThucHeThong_TatChuongNguoiNhan()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var goi = await f.Goi(a, hoiThoai);

        await f.Service.BLKetThucHeThongAsync(goi.id, KetQuaCuocGoi.hoan_thanh, CancellationToken.None);

        Assert.Equal(new TatChuongDaGui(b, goi.id, nameof(TrangThaiCuocGoi.ket_thuc), nameof(KetQuaCuocGoi.huy)), Assert.Single(f.Chuong.DaTatChuong));
    }

    [Fact]
    public async Task Xem_TraTrangThaiHienTaiChoCaHaiBenVaChanNguoiLa()
    {
        var f = new Fixture();
        var (a, b, hoiThoai) = f.SeedChat();
        var goi = await f.Goi(a, hoiThoai);

        f.User.UserId = b;
        var dangChuong = await f.Service.BLXemAsync(goi.id, CancellationToken.None);
        Assert.Equal(nameof(TrangThaiCuocGoi.do_chuong), dangChuong.trang_thai);
        Assert.Null(dangChuong.phong);

        await f.KetThuc(a, goi.id);
        f.User.UserId = b;
        Assert.Equal(nameof(KetQuaCuocGoi.huy), (await f.Service.BLXemAsync(goi.id, CancellationToken.None)).ket_qua);

        f.User.UserId = Guid.CreateVersion7();
        await Assert.ThrowsAsync<ForbiddenException>(() => f.Service.BLXemAsync(goi.id, CancellationToken.None));
    }

    [Fact]
    public async Task BatDau_BiHuyTrongLucCapPhong_KhongDoChuong()
    {
        var f = new Fixture();
        var (a, _, hoiThoai) = f.SeedChat();
        f.Phong.KhiCapToken = () =>
        {
            f.User.UserId = a;
            var id = f.CuocGoiStore.All().Single().Id;
            f.Service.BLKetThucAsync(id, CancellationToken.None).GetAwaiter().GetResult();
        };

        await f.Goi(a, hoiThoai);

        Assert.Empty(f.Chuong.DaDoChuong);
    }

    private static async Task<(CuocGoiDto? Dto, Exception? Loi)> Thu(Func<Task<CuocGoiDto>> viec)
    {
        try
        {
            return (await viec(), null);
        }
        catch (Exception ex)
        {
            return (null, ex);
        }
    }
}
