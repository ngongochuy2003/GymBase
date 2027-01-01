using GymBase.Base.Auth;
using GymBase.BLBiz.BLNhanTin;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.Realtime;
using GymBase.ModuleContracts.ThongBao;
using GymBase.TestDoubles;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace GymBase.UnitTests.Biz;

/// <summary>Nhóm chat đi theo thành viên của Lộ trình nhóm: ai vào, ai rời, vào từ lúc nào.</summary>
public sealed class NhomChatServiceTests
{
    private sealed class FixedTimeProvider(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }

    private sealed class ThongBaoGhiLai : IThongBaoTao
    {
        public List<(Guid TaiKhoanId, string Loai, Guid DoiTuongId)> DaHuy { get; } = [];

        public Task<Guid> BLTaoAsync(TaoThongBaoRequest request, CancellationToken ct = default) => Task.FromResult(Guid.CreateVersion7());

        public Task<int> BLHuyChoGuiAsync(IReadOnlyCollection<Guid> taiKhoanIds, string maChongTrung, CancellationToken ct = default) =>
            Task.FromResult(0);

        public Task<int> BLHuyChoGuiTheoDoiTuongAsync(Guid taiKhoanId, string loaiDoiTuong, Guid doiTuongId, CancellationToken ct = default)
        {
            DaHuy.Add((taiKhoanId, loaiDoiTuong, doiTuongId));
            return Task.FromResult(1);
        }
    }

    private sealed class Fixture
    {
        public InMemoryStore<lo_trinh> LoTrinhs { get; } = new();
        public InMemoryStore<lo_trinh_thanh_vien> ThanhViens { get; } = new();
        public InMemoryStore<cuoc_tro_chuyen> HoiThoais { get; } = new();
        public InMemoryThanhVienHoiThoaiStore NhomThanhViens { get; } = new();
        public FakeRealtimePublisher Realtime { get; } = new();
        public ThongBaoGhiLai ThongBao { get; } = new();
        public GhiNhanCuocGoiChan CuocGoiChan { get; } = new();
        public NhomChatService Service { get; }
        public Guid Pt { get; } = Guid.CreateVersion7();
        public lo_trinh LoTrinh { get; }

        public Fixture(LoaiLoTrinh loai = LoaiLoTrinh.nhom, bool coPt = true)
        {
            var cuoc = new InMemoryCuocTroChuyenRepository(HoiThoais, NhomThanhViens, LoTrinhs);
            Service = new NhomChatService(
                new InMemoryLoTrinhRepository(
                    LoTrinhs, new InMemoryStore<lich_nhiem_vu>(), ThanhViens, new InMemoryStore<nhat_ky_hoat_dong>(),
                    new InMemoryStore<lo_trinh_nhap>(), new GiaLapSuCo()),
                cuoc,
                ThongBao,
                Realtime,
                CuocGoiChan,
                new NoOpGiaoDich(),
                new FixedTimeProvider(new DateTimeOffset(2026, 12, 9, 10, 0, 0, TimeSpan.Zero)),
                NullLogger<NhomChatService>.Instance);
            LoTrinh = new lo_trinh
            {
                Id = Guid.CreateVersion7(),
                pt_id = coPt ? Pt : null,
                nguoi_tao_id = Pt,
                loai_lo_trinh = loai,
                ten_lo_trinh = "Giảm mỡ 12 tuần",
                trang_thai = TrangThaiLoTrinh.dang_hoat_dong,
            };
            LoTrinhs.TryAdd(LoTrinh);
        }

        public Guid ThemHocVien(TrangThaiThanhVien trangThai, DateTime? ngayPhanHoi = null)
        {
            var id = Guid.CreateVersion7();
            ThanhViens.TryAdd(new lo_trinh_thanh_vien
            {
                lo_trinh_id = LoTrinh.Id,
                hoc_vien_id = id,
                trang_thai = trangThai,
                ngay_phan_hoi = ngayPhanHoi ?? new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc),
            });
            return id;
        }

        public void DoiTrangThai(Guid hocVienId, TrangThaiThanhVien trangThai)
        {
            var tv = ThanhViens.All().Single(t => t.hoc_vien_id == hocVienId);
            tv.trang_thai = trangThai;
            ThanhViens.TryReplace(tv);
        }

        public cuoc_tro_chuyen Nhom => HoiThoais.All().Single();

        public Guid[] NguoiTrongNhom => NhomThanhViens.GetByHoiThoai(Nhom.Id).Select(t => t.tai_khoan_id).ToArray();
    }

    [Fact]
    public async Task LoTrinhNhom_TaoNhomVoiPt_HocVienChuaTraLoiChuaVaoNhom()
    {
        var f = new Fixture();
        f.ThemHocVien(TrangThaiThanhVien.cho_chap_nhan);

        await f.Service.BLDongBoThanhVienAsync(f.LoTrinh.Id);

        Assert.Equal(LoaiCuocTroChuyen.nhom, f.Nhom.loai_cuoc_tro_chuyen);
        Assert.Equal(f.LoTrinh.Id, f.Nhom.lo_trinh_id);
        Assert.Equal("Giảm mỡ 12 tuần", f.Nhom.ten_nhom);
        Assert.Equal([f.Pt], f.NguoiTrongNhom);
    }

    [Theory]
    [InlineData(LoaiLoTrinh.don, true)]
    [InlineData(LoaiLoTrinh.nhom, false)]
    public async Task LoTrinhDonHoacKhongCoPt_KhongCoNhomChat(LoaiLoTrinh loai, bool coPt)
    {
        var f = new Fixture(loai, coPt);
        f.ThemHocVien(TrangThaiThanhVien.tham_gia);

        await f.Service.BLDongBoThanhVienAsync(f.LoTrinh.Id);
        await f.Service.BLDongBoThanhVienAsync(Guid.CreateVersion7());

        Assert.Empty(f.HoiThoais.All());
    }

    [Fact]
    public async Task NhanLoi_VaoNhomTuLucVao_PtThayTronLichSu()
    {
        var f = new Fixture();
        var a = f.ThemHocVien(TrangThaiThanhVien.tham_gia);
        await f.Service.BLDongBoThanhVienAsync(f.LoTrinh.Id);
        var nhom = f.Nhom;
        nhom.thu_tu_cuoi = 7;
        f.HoiThoais.TryReplace(nhom);
        var b = f.ThemHocVien(TrangThaiThanhVien.cho_chap_nhan);
        f.DoiTrangThai(b, TrangThaiThanhVien.tham_gia);

        await f.Service.BLDongBoThanhVienAsync(f.LoTrinh.Id);

        var dong = f.NhomThanhViens.GetByHoiThoai(nhom.Id).ToDictionary(t => t.tai_khoan_id);
        Assert.Equal(3, dong.Count);
        Assert.Equal(0, dong[f.Pt].thu_tu_vao);
        Assert.Equal(0, dong[a].thu_tu_vao);
        Assert.Equal(7, dong[b].thu_tu_vao);
    }

    [Fact]
    public async Task DongBoLai_KhongTaoNhomHayThanhVienTrung()
    {
        var f = new Fixture();
        f.ThemHocVien(TrangThaiThanhVien.tham_gia);

        await f.Service.BLDongBoThanhVienAsync(f.LoTrinh.Id);
        await f.Service.BLDongBoThanhVienAsync(f.LoTrinh.Id);

        Assert.Single(f.HoiThoais.All());
        Assert.Equal(2, f.NguoiTrongNhom.Length);
    }

    [Fact]
    public async Task ChamDut_RoiNhom_HuyPushChuaGui_VaChiNguoiConLaiDuocBao()
    {
        var f = new Fixture();
        var a = f.ThemHocVien(TrangThaiThanhVien.tham_gia);
        var b = f.ThemHocVien(TrangThaiThanhVien.tham_gia);
        await f.Service.BLDongBoThanhVienAsync(f.LoTrinh.Id);
        f.Realtime.Xoa();
        f.DoiTrangThai(a, TrangThaiThanhVien.cham_dut);

        await f.Service.BLDongBoThanhVienAsync(f.LoTrinh.Id);

        Assert.Equal(new[] { f.Pt, b }.OrderBy(i => i), f.NguoiTrongNhom.OrderBy(i => i));
        Assert.Equal((a, "tin_nhan", f.Nhom.Id), Assert.Single(f.ThongBao.DaHuy));
        // Nhóm đang gọi thì người vừa rời bị đuổi khỏi phòng gọi.
        Assert.Equal((f.Nhom.Id, a), Assert.Single(f.CuocGoiChan.DaDuoiKhiRoiNhom));
        // Người còn lại được báo để số thành viên trên máy họ đúng ngay; người đã rời không bao giờ nhận.
        Assert.Equal(new[] { f.Pt, b }.Order(), f.Realtime.DaPhat.Select(p => p.TaiKhoanId).Order());
        Assert.All(f.Realtime.DaPhat, p => Assert.Equal(new HoiThoaiThayDoiSuKien(f.Nhom.Id, "thanh_vien"), p.DuLieu));

        // Đồng bộ lại mà không ai vào hay rời thì không báo nữa.
        f.Realtime.Xoa();
        await f.Service.BLDongBoThanhVienAsync(f.LoTrinh.Id);
        Assert.Empty(f.Realtime.DaPhat);
    }

    [Fact]
    public async Task NguoiKetThucKhiLoTrinhDong_VanOTrongNhom()
    {
        var f = new Fixture();
        var a = f.ThemHocVien(TrangThaiThanhVien.tham_gia);
        await f.Service.BLDongBoThanhVienAsync(f.LoTrinh.Id);
        f.DoiTrangThai(a, TrangThaiThanhVien.da_ket_thuc);

        await f.Service.BLDongBoThanhVienAsync(f.LoTrinh.Id);

        Assert.Contains(a, f.NguoiTrongNhom);
    }

    [Fact]
    public async Task ThemNguoi_PhatHoiThoaiThayDoiChoNguoiConTrongNhomKemNguoiMoi()
    {
        var f = new Fixture();
        await f.Service.BLDongBoThanhVienAsync(f.LoTrinh.Id);
        f.Realtime.Xoa();
        var a = f.ThemHocVien(TrangThaiThanhVien.tham_gia);

        await f.Service.BLDongBoThanhVienAsync(f.LoTrinh.Id);

        var daPhat = f.Realtime.DaPhat;
        Assert.Equal(new[] { f.Pt, a }.OrderBy(i => i), daPhat.Select(p => p.TaiKhoanId).OrderBy(i => i));
        Assert.All(daPhat, p => Assert.Equal(SuKienRealtime.HoiThoaiThayDoi, p.SuKien));
        Assert.Equal(new HoiThoaiThayDoiSuKien(f.Nhom.Id, "thanh_vien"), daPhat[0].DuLieu);
    }

    [Fact]
    public async Task NhomToiDa50Nguoi_HocVienVaoSauKhongVaoDuoc()
    {
        var f = new Fixture();
        var hocViens = Enumerable.Range(0, 50)
            .Select(i => f.ThemHocVien(TrangThaiThanhVien.tham_gia, new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc).AddMinutes(i)))
            .ToList();

        await f.Service.BLDongBoThanhVienAsync(f.LoTrinh.Id);

        Assert.Equal(50, f.NguoiTrongNhom.Length);
        Assert.Contains(f.Pt, f.NguoiTrongNhom);
        // Người nhận lời sớm nhất được giữ chỗ; người thứ 50 (vào cuối) không vào được.
        Assert.Contains(hocViens[48], f.NguoiTrongNhom);
        Assert.DoesNotContain(hocViens[49], f.NguoiTrongNhom);
    }
}
