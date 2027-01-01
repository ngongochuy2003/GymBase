using GymBase.Base.Auth;
using GymBase.BLBiz.BLPt;
using GymBase.DLDI.Contract.DLDanhMuc;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.Entities.DI;
using GymBase.ModuleContracts.DanhMuc;
using GymBase.TestDoubles;
using Xunit;

namespace GymBase.UnitTests.Biz;

public sealed class PtServiceTests
{
    private sealed class TestCurrentUser : ICurrentUser
    {
        public Guid? UserId { get; set; }
        public string? UserName { get; set; }
        public Guid? SessionId { get; set; }
    }

    private sealed class TestDanhMucTraCuu(IDanhMucRepository repo) : IDanhMucTraCuu
    {
        public Task<bool> BLKiemTraDangDungAsync(string maDanhMuc, string ma, CancellationToken ct = default) =>
            repo.DLExistsByMaAsync(maDanhMuc, ma, ct);

        public Task<Guid?> BLTimIdDangDungAsync(string maDanhMuc, string ma, CancellationToken ct = default) =>
            repo.DLFindIdByMaAsync(maDanhMuc, ma, ct);

        public async Task<string?> BLTimMaTheoIdAsync(Guid id, CancellationToken ct = default) =>
            (await repo.DLGetByIdAsync(id, ct))?.ma;

        public Task<IReadOnlyList<Guid>> BLLayIdVaConDangDungAsync(
            string maDanhMuc,
            string ma,
            CancellationToken ct = default) =>
            repo.DLGetIdVaConDangDungAsync(maDanhMuc, ma, ct);

        public async Task<string?> BLTimTenDayDuTheoIdAsync(Guid id, CancellationToken ct = default) =>
            (await repo.DLGetByIdAsync(id, ct))?.ten;

        public async Task<IReadOnlyDictionary<Guid, string>> BLLayTenDayDuAsync(
            IReadOnlyCollection<Guid> ids, CancellationToken ct = default) =>
            (await repo.DLFindByIdsAsync(ids, ct)).ToDictionary(e => e.Id, e => e.ten);

        public async Task<IReadOnlyDictionary<string, string>> BLLayTenTheoMaAsync(string maDanhMuc, CancellationToken ct = default) =>
            (await repo.DLFindByMaDinhDanhAsync(maDanhMuc, ct)).ToDictionary(e => e.ma, e => e.ten);
    }

    [Fact]
    public async Task TimPt_LocTheoTinhPhuongKinhNghiemChuyenMon_VaBaoGomCaHai()
    {
        var danhMucStore = new InMemoryStore<danh_muc>();
        var danhMucRepo = new InMemoryDanhMucRepository(danhMucStore);
        var tinhId = await danhMucRepo.DLFindIdByMaAsync("khu_vuc", "tinh_01", CancellationToken.None);
        var phuongId = Guid.CreateVersion7();
        danhMucStore.TryAdd(new danh_muc
        {
            Id = phuongId,
            ma_dinh_danh = "khu_vuc",
            ma = "phuong_ba_dinh",
            ten = "Ba Đình",
            cap = 2,
            danh_muc_cap_tren_id = tinhId,
            tinh_trang = true,
            ngay_tao = DateTime.UtcNow,
        });

        var hoSoStore = new InMemoryHoSoNguoiDungStore();
        var chiSoStore = new InMemoryChiSoCoTheStore();
        var chanStore = new InMemoryChanTaiKhoanStore();

        var pt1 = Guid.CreateVersion7();
        hoSoStore.Set(new ho_so_nguoi_dung
        {
            tai_khoan_id = pt1,
            loai_nguoi_dung = LoaiNguoiDung.pt,
            ten_hien_thi = "PT Hà Nội",
            khu_vuc_hoat_dong_id = phuongId,
            che_do_hien_thi = CheDoHienThi.cong_khai,
            ngay_tao = DateTime.UtcNow,
        });
        hoSoStore.SetPt(new ho_so_pt
        {
            ho_so_id = pt1,
            chuyen_mon = ["tang_co", "giam_mo"],
            so_nam_kinh_nghiem = 4,
            trang_thai_xac_minh = TrangThaiXacMinh.da_xac_minh,
            ngay_tao = DateTime.UtcNow,
        });

        var ptCaHai = Guid.CreateVersion7();
        hoSoStore.Set(new ho_so_nguoi_dung
        {
            tai_khoan_id = ptCaHai,
            loai_nguoi_dung = LoaiNguoiDung.ca_hai,
            ten_hien_thi = "PT Cả Hai",
            khu_vuc_hoat_dong_id = tinhId,
            che_do_hien_thi = CheDoHienThi.cong_khai,
            ngay_tao = DateTime.UtcNow,
        });
        hoSoStore.SetPt(new ho_so_pt
        {
            ho_so_id = ptCaHai,
            chuyen_mon = ["suc_ben"],
            so_nam_kinh_nghiem = 2,
            trang_thai_xac_minh = TrangThaiXacMinh.chua_xac_minh,
            ngay_tao = DateTime.UtcNow,
        });

        var service = new PtService(
            new InMemoryHoSoNguoiDungRepository(hoSoStore, chiSoStore),
            new InMemoryChanTaiKhoanRepository(chanStore),
            new InMemoryTheoDoiRepository(new InMemoryTheoDoiStore()),
            new TestDanhMucTraCuu(danhMucRepo),
            new TestCurrentUser { UserId = Guid.CreateVersion7() });

        var theoTinh = await service.BLTimPtAsync("tinh_01", null, null, null, 1, 20, CancellationToken.None);
        Assert.Equal(2, theoTinh.data.Count);

        var theoPhuong = await service.BLTimPtAsync("tinh_01", "phuong_ba_dinh", "tren_3_nam", "tang_co", 1, 20, CancellationToken.None);
        Assert.Single(theoPhuong.data);
        Assert.Equal(pt1, theoPhuong.data[0].tai_khoan_id);

        var theoKinhNghiem = await service.BLTimPtAsync(null, null, "1_3_nam", "suc_ben", 1, 20, CancellationToken.None);
        Assert.Single(theoKinhNghiem.data);
        Assert.Equal(ptCaHai, theoKinhNghiem.data[0].tai_khoan_id);
    }

    [Fact]
    public async Task TimPt_TrungKhoaSapXep_CacTrangTheoThuTuId_KhongLapKhongSot()
    {
        var hoSoStore = new InMemoryHoSoNguoiDungStore();
        var ids = Enumerable.Range(0, 25).Select(_ => Guid.NewGuid()).ToList();
        foreach (var id in ids)
        {
            hoSoStore.Set(new ho_so_nguoi_dung
            {
                tai_khoan_id = id,
                loai_nguoi_dung = LoaiNguoiDung.pt,
                ten_hien_thi = "PT Trùng Tên",
                che_do_hien_thi = CheDoHienThi.cong_khai,
            });
            hoSoStore.SetPt(new ho_so_pt { ho_so_id = id, chuyen_mon = ["yoga"], so_nam_kinh_nghiem = 3 });
        }

        var service = new PtService(
            new InMemoryHoSoNguoiDungRepository(hoSoStore, new InMemoryChiSoCoTheStore()),
            new InMemoryChanTaiKhoanRepository(new InMemoryChanTaiKhoanStore()),
            new InMemoryTheoDoiRepository(new InMemoryTheoDoiStore()),
            new TestDanhMucTraCuu(new InMemoryDanhMucRepository(new InMemoryStore<danh_muc>())),
            new TestCurrentUser { UserId = Guid.CreateVersion7() });

        var daTai = new List<Guid>();
        var trang = 1;
        int tongTrang;
        do
        {
            var ketQua = await service.BLTimPtAsync(null, null, null, null, trang, 10, CancellationToken.None);
            tongTrang = ketQua.meta.total_page;
            daTai.AddRange(ketQua.data.Select(p => p.tai_khoan_id));
        }
        while (++trang <= tongTrang);

        Assert.Equal(3, tongTrang);
        Assert.Equal(ids.Order(), daTai);
    }

    [Fact]
    public async Task TimPt_AnNguoiDaChanNhau_CaHaiChieu()
    {
        var hoSoStore = new InMemoryHoSoNguoiDungStore();
        var (toi, chanToi, toiChan, binhThuong) = (Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid());
        foreach (var id in new[] { chanToi, toiChan, binhThuong })
        {
            hoSoStore.Set(new ho_so_nguoi_dung
            {
                tai_khoan_id = id, loai_nguoi_dung = LoaiNguoiDung.pt, ten_hien_thi = "PT", che_do_hien_thi = CheDoHienThi.cong_khai,
            });
            hoSoStore.SetPt(new ho_so_pt { ho_so_id = id, chuyen_mon = ["yoga"], so_nam_kinh_nghiem = 3 });
        }

        var chan = new InMemoryChanTaiKhoanStore();
        chan.Add(chanToi, toi, DateTime.UtcNow);
        chan.Add(toi, toiChan, DateTime.UtcNow);
        var service = new PtService(
            new InMemoryHoSoNguoiDungRepository(hoSoStore, new InMemoryChiSoCoTheStore()),
            new InMemoryChanTaiKhoanRepository(chan),
            new InMemoryTheoDoiRepository(new InMemoryTheoDoiStore()),
            new TestDanhMucTraCuu(new InMemoryDanhMucRepository(new InMemoryStore<danh_muc>())),
            new TestCurrentUser { UserId = toi });

        var ketQua = await service.BLTimPtAsync(null, null, null, null, 1, 20, CancellationToken.None);

        Assert.Equal([binhThuong], ketQua.data.Select(p => p.tai_khoan_id));
        Assert.Equal(1, ketQua.meta.total);
    }
}
