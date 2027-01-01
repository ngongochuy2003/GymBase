using GymBase.BLBiz.BLNguoiDung;
using GymBase.Base.Auth;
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

/// <summary>Gọi nhóm (#79) qua <see cref="CuocGoiService"/>: một cuộc một nhóm, chuông, số người tối đa, rời và đuổi khỏi phòng.</summary>
public sealed class CuocGoiNhomServiceTests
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

    /// <summary>Chuông chậm: chờ tới khi bị hủy, như FCM treo.</summary>
    private sealed class ChuongTreo : IChuongGoi
    {
        public Task BLDoChuongAsync(ChuongGoiDen chuong, CancellationToken ct = default) => Task.Delay(Timeout.Infinite, ct);

        public Task BLTatChuongAsync(Guid nguoiNhanId, Guid cuocGoiId, string trangThai, string? ketQua, CancellationToken ct = default) =>
            Task.Delay(Timeout.Infinite, ct);

        public Task BLDoChuongNhieuAsync(IReadOnlyList<ChuongGoiDen> chuongs, CancellationToken ct = default) => Task.Delay(Timeout.Infinite, ct);

        public Task BLTatChuongNhieuAsync(IReadOnlyCollection<Guid> nguoiNhanIds, Guid cuocGoiId, string trangThai, string? ketQua, string? boQuaMaThietBi = null, CancellationToken ct = default) =>
            Task.Delay(Timeout.Infinite, ct);
    }

    private sealed class Fixture
    {
        public DongHo Time { get; } = new(new DateTimeOffset(2026, 12, 10, 8, 0, 0, TimeSpan.Zero));
        public NguoiDung User { get; } = new();
        public FakePhongGoi Phong { get; } = new();
        public FakeRealtimePublisher Realtime { get; } = new();
        public FakeChuongGoi Chuong { get; } = new();
        public ThongBaoTaoGhiLai ThongBao { get; } = new();
        public InMemoryStore<cuoc_tro_chuyen> HoiThoaiStore { get; } = new();
        public InMemoryThanhVienHoiThoaiStore ThanhVienHoiThoaiStore { get; } = new();
        public InMemoryStore<tin_nhan> TinNhanStore { get; } = new();
        public InMemoryStore<cuoc_goi> CuocGoiStore { get; } = new();
        public InMemoryStore<lo_trinh> LoTrinhStore { get; } = new();
        public InMemoryCuocGoiThanhVienStore CuocGoiThanhVienStore { get; } = new();
        public InMemoryChanTaiKhoanStore ChanStore { get; } = new();
        public CuocGoiService Service { get; }

        public Fixture(IChuongGoi? chuong = null, CuocGoiOptions? cauHinh = null)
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
                chuong ?? Chuong,
                Realtime,
                new TenNguoiDungService(new InMemoryHoSoNguoiDungRepository(new InMemoryHoSoNguoiDungStore(), new InMemoryChiSoCoTheStore()), new FakeTaiKhoanHoTen()),
                new TinNhanCuocGoiService(hoiThoai, tinNhan, loTrinhs, Realtime, ThongBao, NullLogger<TinNhanCuocGoiService>.Instance),
                new NoOpGiaoDich(),
                User,
                Time,
                Options.Create(cauHinh ?? new CuocGoiOptions()),
                NullLogger<CuocGoiService>.Instance);
        }

        /// <summary>Nhóm chat của một lộ trình: <paramref name="soNguoi"/> người, người đầu là PT.</summary>
        public (Guid HoiThoaiId, Guid[] Nguoi, lo_trinh LoTrinh) SeedNhom(
            int soNguoi,
            TrangThaiLoTrinh trangThai = TrangThaiLoTrinh.dang_hoat_dong,
            params int[] tatChuong)
        {
            var nguoi = Enumerable.Range(0, soNguoi).Select(_ => Guid.CreateVersion7()).ToArray();
            var loTrinh = new lo_trinh
            {
                Id = Guid.CreateVersion7(),
                pt_id = nguoi[0],
                nguoi_tao_id = nguoi[0],
                loai_lo_trinh = LoaiLoTrinh.nhom,
                ten_lo_trinh = "Nhóm A",
                trang_thai = trangThai,
            };
            LoTrinhStore.TryAdd(loTrinh);
            var nhom = new cuoc_tro_chuyen
            {
                Id = Guid.CreateVersion7(),
                loai_cuoc_tro_chuyen = LoaiCuocTroChuyen.nhom,
                // Tên lúc tạo nhóm; lộ trình đã đổi tên từ đó, thông báo phải theo tên lộ trình.
                ten_nhom = "Tên cũ",
                lo_trinh_id = loTrinh.Id,
                trang_thai_hoi_thoai = TrangThaiHoiThoai.da_chap_nhan,
            };
            HoiThoaiStore.TryAdd(nhom);
            for (var i = 0; i < soNguoi; i++)
            {
                ThanhVienHoiThoaiStore.Add(new thanh_vien_cuoc_tro_chuyen
                {
                    cuoc_tro_chuyen_id = nhom.Id,
                    tai_khoan_id = nguoi[i],
                    tat_chuong = tatChuong.Contains(i),
                });
            }

            return (nhom.Id, nguoi, loTrinh);
        }

        /// <summary>Chat 1-1 đã chấp nhận giữa hai người.</summary>
        public (Guid A, Guid B, Guid HoiThoaiId) SeedChat1Vs1(Guid a, Guid b)
        {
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

        public TrangThaiThanhVienCuocGoi? TrangThaiCua(Guid cuocGoiId, Guid nguoi) =>
            CuocGoiThanhVienStore.GetByCuocGoi(cuocGoiId).FirstOrDefault(tv => tv.tai_khoan_id == nguoi)?.trang_thai;

        public IReadOnlyList<tin_nhan> DongChat(Guid hoiThoaiId) =>
            TinNhanStore.All().Where(t => t.cuoc_tro_chuyen_id == hoiThoaiId).OrderBy(t => t.thu_tu).ToList();
    }

    [Fact]
    public async Task BatDau_DoChuongMoiNguoiTruNguoiTatChuongNhom()
    {
        var f = new Fixture();
        var (hoiThoai, nguoi, _) = f.SeedNhom(5, tatChuong: 3);

        var goi = await f.Goi(nguoi[0], hoiThoai, LoaiCuocGoi.video);

        Assert.Equal("do_chuong", goi.trang_thai);
        Assert.False(string.IsNullOrEmpty(goi.phong!.token));
        Assert.Equal(TrangThaiThanhVienCuocGoi.da_vao, f.TrangThaiCua(goi.id, nguoi[0]));
        Assert.Equal(
            new[] { nguoi[1], nguoi[2], nguoi[4] }.Order(),
            f.Chuong.DaDoChuong.Select(c => c.NguoiNhanId).Order());
        Assert.All(f.Chuong.DaDoChuong, c => Assert.Equal((goi.id, nguoi[0], "video"), (c.CuocGoiId, c.NguoiGoiId, c.Loai)));
        Assert.Equal(
            new[] { nguoi[1], nguoi[2], nguoi[4] }.Order(),
            f.Realtime.DaPhat.Where(e => e.SuKien == SuKienRealtime.CuocGoiDen).Select(e => e.TaiKhoanId).Order());
        Assert.Null(f.TrangThaiCua(goi.id, nguoi[3]));
    }

    [Fact]
    public async Task BatDau_NguoiDangOCuocGoiKhacKhongDuocDoChuong()
    {
        var f = new Fixture();
        var (hoiThoai, nguoi, _) = f.SeedNhom(4);
        // nguoi[2] đang gọi 1-1 (người gọi vào phòng ngay) nên đang ở một cuộc gọi khác.
        var chat = f.SeedChat1Vs1(nguoi[2], Guid.CreateVersion7());
        await f.Goi(nguoi[2], chat.HoiThoaiId);

        var goi = await f.Goi(nguoi[0], hoiThoai);

        Assert.Null(f.TrangThaiCua(goi.id, nguoi[2]));
        Assert.DoesNotContain(f.Chuong.DaDoChuong, c => c.CuocGoiId == goi.id && c.NguoiNhanId == nguoi[2]);
        Assert.Contains(f.Chuong.DaDoChuong, c => c.CuocGoiId == goi.id && c.NguoiNhanId == nguoi[1]);
    }

    [Fact]
    public async Task BatDau_MoiNhomChiMotCuocGoi_NguoiBamGoiSauVaoLuonCuocDangDienRa()
    {
        var f = new Fixture();
        var (hoiThoai, nguoi, _) = f.SeedNhom(4);
        var dau = await f.Goi(nguoi[0], hoiThoai);

        var sau = await f.Goi(nguoi[2], hoiThoai);

        Assert.Equal(dau.id, sau.id);
        Assert.Single(f.CuocGoiStore.All());
        Assert.Equal("dang_goi", sau.trang_thai);
        Assert.False(sau.la_nguoi_goi);
        Assert.False(string.IsNullOrEmpty(sau.phong!.token));
        Assert.Equal(TrangThaiThanhVienCuocGoi.da_vao, f.TrangThaiCua(dau.id, nguoi[2]));
        // Chuông dừng ở những người còn lại, chuông không đổ thêm.
        Assert.Equal(3, f.Chuong.DaDoChuong.Count(c => c.CuocGoiId == dau.id));
        Assert.Contains(f.Chuong.DaTatChuong, t => t.NguoiNhanId == nguoi[1] && t.CuocGoiId == dau.id && t.TrangThai == "dang_goi");
        Assert.Equal(TrangThaiThanhVienCuocGoi.nho, f.TrangThaiCua(dau.id, nguoi[1]));
    }

    [Fact]
    public async Task Nghe_NguoiDauTienChuyenDangGoi_ChuongDungOMoiNguoi_NguoiNhoVanThamGiaDuoc()
    {
        var f = new Fixture();
        var (hoiThoai, nguoi, _) = f.SeedNhom(4, tatChuong: 3);
        var goi = await f.Goi(nguoi[0], hoiThoai);

        var nghe = await f.Nghe(nguoi[1], goi.id);

        Assert.Equal("dang_goi", nghe.trang_thai);
        Assert.False(string.IsNullOrEmpty(nghe.phong!.token));
        Assert.Equal(TrangThaiThanhVienCuocGoi.nho, f.TrangThaiCua(goi.id, nguoi[2]));
        Assert.Equal(
            new[] { nguoi[1], nguoi[2] }.Order(),
            f.Chuong.DaTatChuong.Where(t => t.TrangThai == "dang_goi").Select(t => t.NguoiNhanId).Order());
        // Người đã lỡ chuông, và người tắt chuông nhóm (chưa có dòng), đều Tham gia được khi cuộc gọi còn diễn ra.
        var tre = await f.Nghe(nguoi[2], goi.id);
        var tatChuong = await f.Nghe(nguoi[3], goi.id);
        Assert.Equal("dang_goi", tre.trang_thai);
        Assert.Equal("dang_goi", tatChuong.trang_thai);
        Assert.Equal(TrangThaiThanhVienCuocGoi.da_vao, f.TrangThaiCua(goi.id, nguoi[2]));
        Assert.Equal(TrangThaiThanhVienCuocGoi.da_vao, f.TrangThaiCua(goi.id, nguoi[3]));
    }

    [Fact]
    public async Task Nghe_NguoiNgoaiNhomVaNguoiDaRoiNhom_BiTuChoi()
    {
        var f = new Fixture();
        var (hoiThoai, nguoi, _) = f.SeedNhom(3);
        var goi = await f.Goi(nguoi[0], hoiThoai);
        f.ThanhVienHoiThoaiStore.Roi(hoiThoai, nguoi[2], f.Time.GetUtcNow().UtcDateTime);

        await Assert.ThrowsAsync<ForbiddenException>(() => f.Nghe(Guid.CreateVersion7(), goi.id));
        await Assert.ThrowsAsync<ForbiddenException>(() => f.Nghe(nguoi[2], goi.id));
        f.User.UserId = nguoi[2];
        await Assert.ThrowsAsync<ForbiddenException>(() => f.Service.BLXemAsync(goi.id, CancellationToken.None));
    }

    [Fact]
    public async Task Nghe_GoiVideoToiDa8Nguoi_NguoiThuChinBiTuChoi()
    {
        var f = new Fixture();
        var (hoiThoai, nguoi, _) = f.SeedNhom(10);
        var goi = await f.Goi(nguoi[0], hoiThoai, LoaiCuocGoi.video);
        for (var i = 1; i < 8; i++)
        {
            await f.Nghe(nguoi[i], goi.id);
        }

        var loi = await Assert.ThrowsAsync<ConflictException>(() => f.Nghe(nguoi[8], goi.id));

        Assert.Equal(BizErrorCodes.CallFull, loi.Code);
        Assert.NotEqual(TrangThaiThanhVienCuocGoi.da_vao, f.TrangThaiCua(goi.id, nguoi[8]));
        // Người đã ở trong bấm lại thì chỉ cấp lại token, không tính thêm.
        var lai = await f.Nghe(nguoi[3], goi.id);
        Assert.False(string.IsNullOrEmpty(lai.phong!.token));
    }

    [Fact]
    public async Task Nghe_GoiThoaiNhomTheoSoNguoiToiDaCauHinh()
    {
        var f = new Fixture(cauHinh: new CuocGoiOptions { NguoiToiDaGoiThoaiNhom = 3 });
        var (hoiThoai, nguoi, _) = f.SeedNhom(5);
        var goi = await f.Goi(nguoi[0], hoiThoai);
        await f.Nghe(nguoi[1], goi.id);
        await f.Nghe(nguoi[2], goi.id);

        var loi = await Assert.ThrowsAsync<ConflictException>(() => f.Nghe(nguoi[3], goi.id));

        Assert.Equal(BizErrorCodes.CallFull, loi.Code);
    }

    [Fact]
    public async Task BatDau_NhomChiDoc_KhongGoiDuoc()
    {
        var f = new Fixture();
        var (hoiThoai, nguoi, _) = f.SeedNhom(3, TrangThaiLoTrinh.hoan_thanh);

        var loi = await Assert.ThrowsAsync<BusinessRuleException>(() => f.Goi(nguoi[0], hoiThoai));

        Assert.Equal(BizErrorCodes.GroupChatReadOnly, loi.Code);
    }

    [Fact]
    public async Task BatDau_NguoiKhongThuocNhom_BiTuChoi()
    {
        var f = new Fixture();
        var (hoiThoai, _, _) = f.SeedNhom(3);

        await Assert.ThrowsAsync<ForbiddenException>(() => f.Goi(Guid.CreateVersion7(), hoiThoai));
    }

    [Fact]
    public async Task KhongAiVao_QuaHanDoChuong_CuocGoiTuKetThucThanhNho()
    {
        var f = new Fixture();
        var (hoiThoai, nguoi, _) = f.SeedNhom(4);
        var goi = await f.Goi(nguoi[0], hoiThoai);

        f.Time.Now = f.Time.Now.AddSeconds(31);
        var soNho = await f.Service.BLXuLyQuaHanAsync(CancellationToken.None);

        Assert.Equal(1, soNho);
        var xong = f.CuocGoiStore.Find(goi.id)!;
        Assert.Equal((TrangThaiCuocGoi.ket_thuc, KetQuaCuocGoi.nho), (xong.trang_thai, xong.ket_qua));
        Assert.Equal("Cuộc gọi nhỡ", Assert.Single(f.DongChat(hoiThoai)).noi_dung);
        Assert.Equal(1, f.Chuong.DaTatChuong.Count(t => t.TrangThai == "ket_thuc" && t.KetQua == "nho" && t.NguoiNhanId == nguoi[1]));
        Assert.Contains(f.Phong.DaDong, p => p == goi.id);
    }

    [Fact]
    public async Task KhongAiVao_BaoNhoChoNguoiDuocDoChuong_BoQuaNguoiTatChuong()
    {
        var f = new Fixture();
        var (hoiThoai, nguoi, _) = f.SeedNhom(4, tatChuong: 2);
        await f.Goi(nguoi[0], hoiThoai);

        f.Time.Now = f.Time.Now.AddSeconds(31);
        await f.Service.BLXuLyQuaHanAsync(CancellationToken.None);

        Assert.Equal(new[] { nguoi[1], nguoi[3] }.Order(), f.ThongBao.DaTao.Select(t => t.TaiKhoanId).Order());
        Assert.All(f.ThongBao.DaTao, t => Assert.EndsWith(" · Nhóm A", t.TieuDe));
    }

    [Fact]
    public async Task BatDau_CuocCuQuaHanDoChuongMaWorkerChuaDong_DongThanhNhoVaDongPhongRoiGoiMoi()
    {
        var f = new Fixture();
        var (hoiThoai, nguoi, _) = f.SeedNhom(3);
        var cu = await f.Goi(nguoi[0], hoiThoai);
        f.Time.Now = f.Time.Now.AddSeconds(31);

        var moi = await f.Goi(nguoi[1], hoiThoai);

        Assert.NotEqual(cu.id, moi.id);
        Assert.Equal(KetQuaCuocGoi.nho, f.CuocGoiStore.Find(cu.id)!.ket_qua);
        Assert.Contains(cu.id, f.Phong.DaDong);
        Assert.Equal("do_chuong", moi.trang_thai);
    }

    [Fact]
    public async Task BatDau_LiveKitHetGioKhiDongPhongCuocCu_VanGoiMoiDuoc()
    {
        var f = new Fixture();
        var (hoiThoai, nguoi, _) = f.SeedNhom(3);
        var cu = await f.Goi(nguoi[0], hoiThoai);
        f.Time.Now = f.Time.Now.AddSeconds(31);
        f.Phong.KhiGoiHttp = _ => throw new TaskCanceledException("HttpClient hết giờ.", new TimeoutException());

        var moi = await f.Goi(nguoi[1], hoiThoai);

        Assert.NotEqual(cu.id, moi.id);
        Assert.Equal("do_chuong", moi.trang_thai);
    }

    [Fact]
    public async Task NguoiGoiHuyKhiConDoChuong_CuocGoiKetThucHuy()
    {
        var f = new Fixture();
        var (hoiThoai, nguoi, _) = f.SeedNhom(3);
        var goi = await f.Goi(nguoi[0], hoiThoai);

        var xong = await f.KetThuc(nguoi[0], goi.id);

        Assert.Equal(("ket_thuc", "huy"), (xong.trang_thai, xong.ket_qua));
    }

    [Fact]
    public async Task TuChoi_ChiNguoiDoThoiDoChuong_CuocGoiVanTiepTucChoNguoiKhac()
    {
        var f = new Fixture();
        var (hoiThoai, nguoi, _) = f.SeedNhom(4);
        var goi = await f.Goi(nguoi[0], hoiThoai);

        var tuChoi = await f.TuChoi(nguoi[1], goi.id);

        Assert.Equal("do_chuong", tuChoi.trang_thai);
        Assert.Equal(TrangThaiThanhVienCuocGoi.tu_choi, f.TrangThaiCua(goi.id, nguoi[1]));
        Assert.Equal(TrangThaiThanhVienCuocGoi.dang_do_chuong, f.TrangThaiCua(goi.id, nguoi[2]));
        var nghe = await f.Nghe(nguoi[2], goi.id);
        Assert.Equal("dang_goi", nghe.trang_thai);
    }

    [Fact]
    public async Task KetThuc_TrongLucDangGoi_NguoiRoiConCuocGoiTiepTucChoToiNguoiCuoi()
    {
        var f = new Fixture();
        var (hoiThoai, nguoi, _) = f.SeedNhom(4);
        var goi = await f.Goi(nguoi[0], hoiThoai);
        await f.Nghe(nguoi[1], goi.id);
        await f.Nghe(nguoi[2], goi.id);

        var khiMotNguoiRoi = await f.KetThuc(nguoi[0], goi.id);
        Assert.Equal("dang_goi", khiMotNguoiRoi.trang_thai);
        Assert.Equal(TrangThaiThanhVienCuocGoi.da_roi, f.TrangThaiCua(goi.id, nguoi[0]));
        Assert.Empty(f.DongChat(hoiThoai));

        await f.KetThuc(nguoi[1], goi.id);
        var cuoi = await f.KetThuc(nguoi[2], goi.id);

        Assert.Equal(("ket_thuc", "hoan_thanh"), (cuoi.trang_thai, cuoi.ket_qua));
        Assert.StartsWith("Cuộc gọi thoại", Assert.Single(f.DongChat(hoiThoai)).noi_dung);
        Assert.Contains(f.Phong.DaDong, p => p == goi.id);
        // Gọi lại khi đã xong là an toàn.
        Assert.Equal("ket_thuc", (await f.KetThuc(nguoi[2], goi.id)).trang_thai);
    }

    [Fact]
    public async Task DuoiKhiRoiNhom_NguoiBiDuoiKhoiPhong_CuocGoiConNguoiKhacThiTiepTuc()
    {
        var f = new Fixture();
        var (hoiThoai, nguoi, _) = f.SeedNhom(4);
        var goi = await f.Goi(nguoi[0], hoiThoai);
        await f.Nghe(nguoi[1], goi.id);
        await f.Nghe(nguoi[2], goi.id);
        f.ThanhVienHoiThoaiStore.Roi(hoiThoai, nguoi[2], f.Time.GetUtcNow().UtcDateTime);

        await f.Service.BLDuoiKhiRoiNhomAsync(hoiThoai, nguoi[2], CancellationToken.None);

        Assert.Equal((goi.id, nguoi[2]), Assert.Single(f.Phong.DaDuoi));
        Assert.Equal(TrangThaiThanhVienCuocGoi.da_roi, f.TrangThaiCua(goi.id, nguoi[2]));
        Assert.Equal(TrangThaiCuocGoi.dang_goi, f.CuocGoiStore.Find(goi.id)!.trang_thai);
        Assert.Contains(f.Realtime.DaPhat, e => e.TaiKhoanId == nguoi[2] && e.SuKien == SuKienRealtime.CuocGoiThayDoi);
    }

    [Fact]
    public async Task DuoiKhiRoiNhom_LiveKitHetGio_NguoiDoVanRoiCuocGoi()
    {
        var f = new Fixture();
        var (hoiThoai, nguoi, _) = f.SeedNhom(4);
        var goi = await f.Goi(nguoi[0], hoiThoai);
        await f.Nghe(nguoi[1], goi.id);
        await f.Nghe(nguoi[2], goi.id);
        f.ThanhVienHoiThoaiStore.Roi(hoiThoai, nguoi[2], f.Time.GetUtcNow().UtcDateTime);
        f.Phong.KhiGoiHttp = _ => throw new TaskCanceledException("HttpClient hết giờ.", new TimeoutException());

        await f.Service.BLDuoiKhiRoiNhomAsync(hoiThoai, nguoi[2], CancellationToken.None);

        Assert.Equal(TrangThaiThanhVienCuocGoi.da_roi, f.TrangThaiCua(goi.id, nguoi[2]));
    }

    [Fact]
    public async Task DuoiKhiRoiNhom_LaNguoiCuoiOTrongPhong_CuocGoiKetThuc()
    {
        var f = new Fixture();
        var (hoiThoai, nguoi, _) = f.SeedNhom(3);
        var goi = await f.Goi(nguoi[0], hoiThoai);
        await f.Nghe(nguoi[1], goi.id);
        await f.KetThuc(nguoi[0], goi.id);
        f.ThanhVienHoiThoaiStore.Roi(hoiThoai, nguoi[1], f.Time.GetUtcNow().UtcDateTime);

        await f.Service.BLDuoiKhiRoiNhomAsync(hoiThoai, nguoi[1], CancellationToken.None);

        var xong = f.CuocGoiStore.Find(goi.id)!;
        Assert.Equal((TrangThaiCuocGoi.ket_thuc, KetQuaCuocGoi.hoan_thanh), (xong.trang_thai, xong.ket_qua));
    }

    [Fact]
    public async Task DuoiKhiRoiNhom_NguoiGoiBiLoaiKhiConDoChuong_CuocGoiHuy()
    {
        var f = new Fixture();
        var (hoiThoai, nguoi, _) = f.SeedNhom(3);
        var goi = await f.Goi(nguoi[0], hoiThoai);
        f.ThanhVienHoiThoaiStore.Roi(hoiThoai, nguoi[0], f.Time.GetUtcNow().UtcDateTime);

        await f.Service.BLDuoiKhiRoiNhomAsync(hoiThoai, nguoi[0], CancellationToken.None);

        Assert.Equal(KetQuaCuocGoi.huy, f.CuocGoiStore.Find(goi.id)!.ket_qua);
    }

    [Fact]
    public async Task DuoiKhiRoiNhom_NhomKhongCoCuocGoi_KhongLamGi()
    {
        var f = new Fixture();
        var (hoiThoai, nguoi, _) = f.SeedNhom(3);

        await f.Service.BLDuoiKhiRoiNhomAsync(hoiThoai, nguoi[1], CancellationToken.None);

        Assert.Empty(f.Phong.DaDuoi);
    }

    [Fact]
    public async Task ChanTaiKhoan_HaiNguoiOChungCuocGoiNhom_KhongDongCuocGoiNhom()
    {
        var f = new Fixture();
        var (hoiThoai, nguoi, _) = f.SeedNhom(3);
        var goi = await f.Goi(nguoi[0], hoiThoai);
        await f.Nghe(nguoi[1], goi.id);

        await f.Service.BLDongKhiChanAsync(nguoi[1], nguoi[0], CancellationToken.None);

        Assert.Equal(TrangThaiCuocGoi.dang_goi, f.CuocGoiStore.Find(goi.id)!.trang_thai);
        Assert.Empty(f.Phong.DaDuoi);
    }

    [Fact]
    public async Task MatKetNoiQuaHan_ChiNguoiDoRoi_CuocGoiNhomConNguoiThiTiepTuc()
    {
        var f = new Fixture();
        var (hoiThoai, nguoi, _) = f.SeedNhom(3);
        var goi = await f.Goi(nguoi[0], hoiThoai);
        await f.Nghe(nguoi[1], goi.id);

        var ketThuc1 = await f.Service.BLXuLyMatKetNoiAsync(goi.id, nguoi[1], CancellationToken.None);

        Assert.True(ketThuc1);
        Assert.Equal(TrangThaiCuocGoi.dang_goi, f.CuocGoiStore.Find(goi.id)!.trang_thai);
        Assert.Equal(TrangThaiThanhVienCuocGoi.da_roi, f.TrangThaiCua(goi.id, nguoi[1]));
        await f.Service.BLXuLyMatKetNoiAsync(goi.id, nguoi[0], CancellationToken.None);
        Assert.Equal(TrangThaiCuocGoi.ket_thuc, f.CuocGoiStore.Find(goi.id)!.trang_thai);
    }

    [Fact]
    public async Task XemDangDienRa_ThanhVienNhomThayCuocGoiDangDienRa_NguoiNgoaiBiTuChoi()
    {
        var f = new Fixture();
        var (hoiThoai, nguoi, _) = f.SeedNhom(3, tatChuong: 2);
        f.User.UserId = nguoi[2];
        Assert.Null(await f.Service.BLXemDangDienRaAsync(hoiThoai, CancellationToken.None));
        var goi = await f.Goi(nguoi[0], hoiThoai);

        f.User.UserId = nguoi[2];
        var thay = await f.Service.BLXemDangDienRaAsync(hoiThoai, CancellationToken.None);

        Assert.Equal(goi.id, thay!.id);
        f.User.UserId = Guid.CreateVersion7();
        await Assert.ThrowsAsync<ForbiddenException>(() => f.Service.BLXemDangDienRaAsync(hoiThoai, CancellationToken.None));
    }

    [Fact]
    public async Task BatDau_FcmTreoQuaGioiHan_RequestKhongBiGiuLai_CuocGoiVanTao()
    {
        var f = new Fixture(new ChuongTreo(), new CuocGoiOptions { ChoPhatChuongToiDaGiay = 1 });
        var (hoiThoai, nguoi, _) = f.SeedNhom(5);

        var batDau = DateTime.UtcNow;
        var goi = await f.Goi(nguoi[0], hoiThoai);

        Assert.True(DateTime.UtcNow - batDau < TimeSpan.FromSeconds(5));
        Assert.Equal("do_chuong", goi.trang_thai);
        Assert.Equal(4, f.Realtime.DaPhat.Count(e => e.SuKien == SuKienRealtime.CuocGoiDen));
    }

    [Fact]
    public async Task BatDau_FcmHong_CuocGoiVanTaoVaNguoiNhanVanCoSuKienRealtime()
    {
        var f = new Fixture();
        f.Chuong.Hong = true;
        var (hoiThoai, nguoi, _) = f.SeedNhom(3);

        var goi = await f.Goi(nguoi[0], hoiThoai);

        Assert.Equal("do_chuong", goi.trang_thai);
        Assert.Equal(2, f.Realtime.DaPhat.Count(e => e.SuKien == SuKienRealtime.CuocGoiDen));
    }
}
