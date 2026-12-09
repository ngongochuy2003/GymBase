using GymBase.Base.Exceptions;
using GymBase.DLBiz.MySql.DLCuocGoi;
using GymBase.DLBiz.MySql.DLNhanTin;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using Microsoft.EntityFrameworkCore;

namespace GymBase.IntegrationTests.MySql;

/// <summary>
/// Các câu truy vấn của cuộc gọi và Nhóm chat trên MySQL 8.4 thật: dịch được sang SQL, UPDATE có điều kiện trả đúng số dòng, unique
/// index trên cột sinh (<c>tai_khoan_dang_noi</c>, <c>cuoc_tro_chuyen_song</c>) chặn đúng. Cần biến <c>GYMBASE_TEST_MYSQL</c>.
/// </summary>
[Trait("Category", "MySql")]
public sealed class MySqlCuocGoiRepositoryTests : IAsyncLifetime
{
    public Task InitializeAsync() => MySqlThat.SanSangAsync();

    public Task DisposeAsync() => Task.CompletedTask;

    private static CuocGoiRepository Repo(out Persistence.AppDbContext db)
    {
        db = MySqlThat.TaoDb();
        return new CuocGoiRepository(db);
    }

    private static async Task<cuoc_goi> TaoCuocGoiAsync(
        Guid hoiThoai,
        Guid nguoiGoi,
        TrangThaiCuocGoi trangThai,
        DateTime? hetHan = null)
    {
        var cg = new cuoc_goi
        {
            cuoc_tro_chuyen_id = hoiThoai,
            nguoi_goi_id = nguoiGoi,
            ma_client = Guid.NewGuid(),
            loai = LoaiCuocGoi.thoai,
            trang_thai = trangThai,
            ket_qua = trangThai == TrangThaiCuocGoi.ket_thuc ? KetQuaCuocGoi.huy : null,
            ngay_tao = DateTime.UtcNow,
            ngay_het_han = hetHan ?? DateTime.UtcNow.AddSeconds(45),
        };
        await using var db = MySqlThat.TaoDb();
        db.Add(cg);
        await db.SaveChangesAsync();
        return cg;
    }

    private static async Task ThemThanhVienAsync(Guid cuocGoi, Guid taiKhoan, TrangThaiThanhVienCuocGoi trangThai)
    {
        await using var db = MySqlThat.TaoDb();
        db.Add(new cuoc_goi_thanh_vien { cuoc_goi_id = cuocGoi, tai_khoan_id = taiKhoan, trang_thai = trangThai });
        await db.SaveChangesAsync();
    }

    private static async Task<cuoc_goi_thanh_vien> ThanhVienAsync(Guid cuocGoi, Guid taiKhoan)
    {
        await using var db = MySqlThat.TaoDb();
        return await db.Set<cuoc_goi_thanh_vien>().SingleAsync(tv => tv.cuoc_goi_id == cuocGoi && tv.tai_khoan_id == taiKhoan);
    }

    private static async Task<cuoc_goi> CuocGoiAsync(Guid id)
    {
        await using var db = MySqlThat.TaoDb();
        return await db.Set<cuoc_goi>().SingleAsync(c => c.Id == id);
    }

    [MySqlFact]
    public async Task Mat_ket_noi_dich_duoc_Set_Any_trong_ExecuteUpdate_va_giu_moc_dau()
    {
        var a = await MySqlDuLieuMau.TaiKhoanAsync();
        var b = await MySqlDuLieuMau.TaiKhoanAsync();
        var ht = await MySqlDuLieuMau.HoiThoaiTrucTiepAsync(a, b);
        var cg = await TaoCuocGoiAsync(ht, a, TrangThaiCuocGoi.dang_goi);
        await ThemThanhVienAsync(cg.Id, a, TrangThaiThanhVienCuocGoi.da_vao);
        await ThemThanhVienAsync(cg.Id, b, TrangThaiThanhVienCuocGoi.dang_do_chuong);

        var moc1 = new DateTime(2026, 12, 10, 1, 0, 0, DateTimeKind.Utc);
        var moc2 = moc1.AddSeconds(10);
        var repo = Repo(out var db);
        await using var _ = db;

        Assert.True(await repo.DLSetMatKetNoiAsync(cg.Id, a, moc1, default));
        Assert.False(await repo.DLSetMatKetNoiAsync(cg.Id, a, moc2, default)); // đã có mốc: giữ mốc đầu
        Assert.Equal(moc1, (await ThanhVienAsync(cg.Id, a)).mat_ket_noi_luc);
        Assert.False(await repo.DLSetMatKetNoiAsync(cg.Id, b, moc1, default)); // chưa da_vao

        // Hết hạn mốc đầu tính theo <= truocLuc, cuộc phải đang dang_goi.
        var quaHan = await repo.DLGetMatKetNoiQuaHanAsync(moc1, 50, default);
        Assert.Contains(quaHan, tv => tv.cuoc_goi_id == cg.Id && tv.tai_khoan_id == a);
        Assert.DoesNotContain(await repo.DLGetMatKetNoiQuaHanAsync(moc1.AddSeconds(-1), 50, default), tv => tv.cuoc_goi_id == cg.Id);

        Assert.True(await repo.DLClearMatKetNoiAsync(cg.Id, a, default));
        Assert.False(await repo.DLClearMatKetNoiAsync(cg.Id, a, default));
        Assert.Null((await ThanhVienAsync(cg.Id, a)).mat_ket_noi_luc);
    }

    [MySqlFact]
    public async Task Mat_ket_noi_khong_ghi_khi_cuoc_goi_khong_con_dang_goi()
    {
        var a = await MySqlDuLieuMau.TaiKhoanAsync();
        var b = await MySqlDuLieuMau.TaiKhoanAsync();
        var ht = await MySqlDuLieuMau.HoiThoaiTrucTiepAsync(a, b);
        var cg = await TaoCuocGoiAsync(ht, a, TrangThaiCuocGoi.do_chuong);
        await ThemThanhVienAsync(cg.Id, a, TrangThaiThanhVienCuocGoi.da_vao);

        var repo = Repo(out var db);
        await using var _ = db;
        Assert.False(await repo.DLSetMatKetNoiAsync(cg.Id, a, DateTime.UtcNow, default));
        Assert.Null((await ThanhVienAsync(cg.Id, a)).mat_ket_noi_luc);
    }

    [MySqlFact]
    public async Task Cac_UPDATE_co_dieu_kien_tra_dung_so_dong()
    {
        var a = await MySqlDuLieuMau.TaiKhoanAsync();
        var b = await MySqlDuLieuMau.TaiKhoanAsync();
        var ht = await MySqlDuLieuMau.HoiThoaiTrucTiepAsync(a, b);
        var now = new DateTime(2026, 12, 10, 2, 0, 0, DateTimeKind.Utc);
        var cg = await TaoCuocGoiAsync(ht, a, TrangThaiCuocGoi.do_chuong, hetHan: now.AddSeconds(30));
        await ThemThanhVienAsync(cg.Id, a, TrangThaiThanhVienCuocGoi.da_vao);
        await ThemThanhVienAsync(cg.Id, b, TrangThaiThanhVienCuocGoi.dang_do_chuong);
        var repo = Repo(out var db);
        await using var _ = db;

        // Hết hạn đổ chuông: không chuyển được.
        Assert.False(await repo.DLChuyenDangGoiAsync(cg.Id, now.AddSeconds(30), default));
        Assert.True(await repo.DLChuyenDangGoiAsync(cg.Id, now, default));
        Assert.False(await repo.DLChuyenDangGoiAsync(cg.Id, now, default)); // bên kia thua
        var dangGoi = await CuocGoiAsync(cg.Id);
        Assert.Equal(TrangThaiCuocGoi.dang_goi, dangGoi.trang_thai);
        Assert.Equal(now, dangGoi.ngay_bat_dau);

        Assert.True(await repo.DLVaoAsync(cg.Id, b, null, now, default));
        Assert.False(await repo.DLVaoAsync(cg.Id, b, null, now, default)); // không còn dang_do_chuong
        Assert.Contains(await repo.DLGetDangGoiAsync(1000, default), c => c.Id == cg.Id);

        Assert.False(await repo.DLKetThucAsync(cg.Id, TrangThaiCuocGoi.do_chuong, KetQuaCuocGoi.huy, now, default));
        Assert.True(await repo.DLKetThucAsync(cg.Id, TrangThaiCuocGoi.dang_goi, KetQuaCuocGoi.hoan_thanh, now, default));
        Assert.False(await repo.DLKetThucAsync(cg.Id, TrangThaiCuocGoi.dang_goi, KetQuaCuocGoi.loi, now, default));
        var xong = await CuocGoiAsync(cg.Id);
        Assert.Equal((TrangThaiCuocGoi.ket_thuc, KetQuaCuocGoi.hoan_thanh), (xong.trang_thai, xong.ket_qua));

        await repo.DLKetThucThanhVienAsync(cg.Id, TrangThaiThanhVienCuocGoi.nho, now, default);
        Assert.Equal(TrangThaiThanhVienCuocGoi.da_roi, (await ThanhVienAsync(cg.Id, a)).trang_thai);
        Assert.Equal(TrangThaiThanhVienCuocGoi.da_roi, (await ThanhVienAsync(cg.Id, b)).trang_thai);
    }

    [MySqlFact]
    public async Task Cuoc_goi_qua_han_do_chuong_loc_theo_ngay_het_han()
    {
        var a = await MySqlDuLieuMau.TaiKhoanAsync();
        var b = await MySqlDuLieuMau.TaiKhoanAsync();
        var ht = await MySqlDuLieuMau.HoiThoaiTrucTiepAsync(a, b);
        var cg = await TaoCuocGoiAsync(ht, a, TrangThaiCuocGoi.do_chuong, hetHan: DateTime.UtcNow.AddSeconds(-5));
        var repo = Repo(out var db);
        await using var _ = db;
        Assert.Contains(await repo.DLGetQuaHanAsync(DateTime.UtcNow, 1000, default), c => c.Id == cg.Id);
        Assert.DoesNotContain(await repo.DLGetQuaHanAsync(DateTime.UtcNow.AddMinutes(-1), 1000, default), c => c.Id == cg.Id);
    }

    [MySqlFact]
    public async Task Unique_tai_khoan_dang_noi_chan_nguoi_o_hai_cuoc_goi_va_chi_tinh_da_vao()
    {
        var a = await MySqlDuLieuMau.TaiKhoanAsync();
        var b = await MySqlDuLieuMau.TaiKhoanAsync();
        var c = await MySqlDuLieuMau.TaiKhoanAsync();
        var ht1 = await MySqlDuLieuMau.HoiThoaiTrucTiepAsync(a, b);
        var ht2 = await MySqlDuLieuMau.HoiThoaiTrucTiepAsync(b, c);
        var cg1 = await TaoCuocGoiAsync(ht1, a, TrangThaiCuocGoi.dang_goi);
        var cg2 = await TaoCuocGoiAsync(ht2, c, TrangThaiCuocGoi.do_chuong);
        await ThemThanhVienAsync(cg1.Id, a, TrangThaiThanhVienCuocGoi.da_vao);
        await ThemThanhVienAsync(cg1.Id, b, TrangThaiThanhVienCuocGoi.da_vao);
        await ThemThanhVienAsync(cg2.Id, c, TrangThaiThanhVienCuocGoi.da_vao);
        // Đổ chuông ở cuộc khác thì không vi phạm (chỉ da_vao mới có giá trị trong cột sinh).
        await ThemThanhVienAsync(cg2.Id, b, TrangThaiThanhVienCuocGoi.dang_do_chuong);

        var repo = Repo(out var db);
        await using var _ = db;
        Assert.True(await repo.DLExistsDangBanAsync(b, default));
        Assert.Equal(new[] { b }, (await repo.DLGetDangNoiAsync(new[] { b, c }, default)).Where(x => x == b).ToArray());

        // b bấm nghe cuộc 2 khi đang ở cuộc 1: unique index chặn, DL đổi thành ConflictException và dòng giữ nguyên.
        await Assert.ThrowsAsync<ConflictException>(() => repo.DLVaoAsync(cg2.Id, b, null, DateTime.UtcNow, default));
        Assert.Equal(TrangThaiThanhVienCuocGoi.dang_do_chuong, (await ThanhVienAsync(cg2.Id, b)).trang_thai);

        var repo2 = Repo(out var db2);
        await using var _2 = db2;
        await Assert.ThrowsAsync<ConflictException>(() => repo2.DLThamGiaAsync(cg2.Id, b, null, DateTime.UtcNow, default));

        // Thêm mới người đã ở cuộc khác thành da_vao cũng bị chặn.
        var d = await MySqlDuLieuMau.TaiKhoanAsync();
        var repo3 = Repo(out var db3);
        await using var _3 = db3;
        await repo3.DLThemThanhVienAsync(
            new cuoc_goi_thanh_vien { cuoc_goi_id = cg2.Id, tai_khoan_id = d, trang_thai = TrangThaiThanhVienCuocGoi.da_vao }, default);
        var repo4 = Repo(out var db4);
        await using var _4 = db4;
        await Assert.ThrowsAsync<ConflictException>(() => repo4.DLThemThanhVienAsync(
            new cuoc_goi_thanh_vien { cuoc_goi_id = cg1.Id, tai_khoan_id = d, trang_thai = TrangThaiThanhVienCuocGoi.da_vao }, default));

        // Cuộc 1 kết thúc, mọi thành viên da_roi: b vào được cuộc 2.
        var now = DateTime.UtcNow;
        Assert.True(await repo.DLKetThucAsync(cg1.Id, TrangThaiCuocGoi.dang_goi, KetQuaCuocGoi.hoan_thanh, now, default));
        await repo.DLKetThucThanhVienAsync(cg1.Id, TrangThaiThanhVienCuocGoi.nho, now, default);
        Assert.False(await repo.DLExistsDangBanAsync(a, default));
        Assert.True(await Repo(out var db5).DLVaoAsync(cg2.Id, b, null, now, default));
        await db5.DisposeAsync();
    }

    [MySqlFact]
    public async Task Unique_cuoc_tro_chuyen_song_chi_cho_mot_cuoc_chua_ket_thuc_moi_hoi_thoai()
    {
        var a = await MySqlDuLieuMau.TaiKhoanAsync();
        var b = await MySqlDuLieuMau.TaiKhoanAsync();
        var ht = await MySqlDuLieuMau.HoiThoaiTrucTiepAsync(a, b);
        var song = await TaoCuocGoiAsync(ht, a, TrangThaiCuocGoi.do_chuong);
        await ThemThanhVienAsync(song.Id, a, TrangThaiThanhVienCuocGoi.da_vao);
        await ThemThanhVienAsync(song.Id, b, TrangThaiThanhVienCuocGoi.dang_do_chuong);

        var ex = await Assert.ThrowsAnyAsync<Exception>(() => TaoCuocGoiAsync(ht, b, TrangThaiCuocGoi.dang_goi));
        Assert.Contains("Duplicate entry", ex.ToString());
        Assert.Contains("cuoc_tro_chuyen_song", ex.ToString());

        // Cuộc đã kết thúc không tính (cột sinh NULL), có thể có nhiều dòng.
        await TaoCuocGoiAsync(ht, b, TrangThaiCuocGoi.ket_thuc);
        await TaoCuocGoiAsync(ht, b, TrangThaiCuocGoi.ket_thuc);

        var repo = Repo(out var db);
        await using var _ = db;
        Assert.Equal(song.Id, (await repo.DLFindSongAsync(ht, default))!.Id);
        Assert.Equal(song.Id, Assert.Single(await repo.DLGetSongGiuaAsync(a, b, default), c => c.Id == song.Id).Id);
    }

    [MySqlFact]
    public async Task Cuoc_goi_trung_ma_client_cua_cung_nguoi_goi_bi_chan_va_tim_lai_duoc()
    {
        var a = await MySqlDuLieuMau.TaiKhoanAsync();
        var b = await MySqlDuLieuMau.TaiKhoanAsync();
        var ht = await MySqlDuLieuMau.HoiThoaiTrucTiepAsync(a, b);
        var cg = await TaoCuocGoiAsync(ht, a, TrangThaiCuocGoi.ket_thuc);
        var repo = Repo(out var db);
        await using var _ = db;
        Assert.Equal(cg.Id, (await repo.DLFindByClientKeyAsync(a, cg.ma_client, default))!.Id);
        Assert.Null(await repo.DLFindByClientKeyAsync(b, cg.ma_client, default));

        await using var db2 = MySqlThat.TaoDb();
        db2.Add(new cuoc_goi
        {
            cuoc_tro_chuyen_id = ht,
            nguoi_goi_id = a,
            ma_client = cg.ma_client,
            loai = LoaiCuocGoi.thoai,
            trang_thai = TrangThaiCuocGoi.ket_thuc,
            ket_qua = KetQuaCuocGoi.huy,
            ngay_tao = DateTime.UtcNow,
            ngay_het_han = DateTime.UtcNow,
        });
        await Assert.ThrowsAsync<DbUpdateException>(() => db2.SaveChangesAsync());
    }

    [MySqlFact]
    public async Task Tham_gia_nhom_them_dong_moi_hoac_dua_nguoi_da_roi_vao_lai()
    {
        var pt = await MySqlDuLieuMau.TaiKhoanAsync();
        var x = await MySqlDuLieuMau.TaiKhoanAsync();
        var y = await MySqlDuLieuMau.TaiKhoanAsync();
        var nhom = await MySqlDuLieuMau.NhomChatAsync(pt, x, y);
        var cg = await TaoCuocGoiAsync(nhom, pt, TrangThaiCuocGoi.dang_goi);
        await ThemThanhVienAsync(cg.Id, pt, TrangThaiThanhVienCuocGoi.da_vao);
        await ThemThanhVienAsync(cg.Id, x, TrangThaiThanhVienCuocGoi.da_roi);
        var repo = Repo(out var db);
        await using var _ = db;
        var now = DateTime.UtcNow;

        await repo.DLThamGiaAsync(cg.Id, x, null, now, default); // đã có dòng: cập nhật
        var tvx = await ThanhVienAsync(cg.Id, x);
        Assert.Equal(TrangThaiThanhVienCuocGoi.da_vao, tvx.trang_thai);
        Assert.Null(tvx.ngay_roi);
        await repo.DLThamGiaAsync(cg.Id, y, null, now, default); // chưa có dòng: thêm
        Assert.Equal(TrangThaiThanhVienCuocGoi.da_vao, (await ThanhVienAsync(cg.Id, y)).trang_thai);

        Assert.True(await repo.DLRoiAsync(cg.Id, y, now, default));
        Assert.False(await repo.DLRoiAsync(cg.Id, y, now, default));
        Assert.True(await repo.DLChuyenThanhVienAsync(cg.Id, x, TrangThaiThanhVienCuocGoi.da_vao, TrangThaiThanhVienCuocGoi.tu_choi, now, default));
        Assert.False(await repo.DLChuyenThanhVienAsync(cg.Id, x, TrangThaiThanhVienCuocGoi.da_vao, TrangThaiThanhVienCuocGoi.tu_choi, now, default));
    }

    [MySqlFact]
    public async Task Dem_chua_doc_nhom_chi_tinh_tin_sau_thu_tu_vao()
    {
        var pt = await MySqlDuLieuMau.TaiKhoanAsync();
        var cu = await MySqlDuLieuMau.TaiKhoanAsync();
        var moi = await MySqlDuLieuMau.TaiKhoanAsync();
        var nhom = await MySqlDuLieuMau.NhomChatAsync(pt, cu);

        // 5 tin của PT (thu_tu 1..5); thành viên "moi" vào sau tin thứ 3.
        await using (var db = MySqlThat.TaoDb())
        {
            for (var i = 1; i <= 5; i++)
            {
                db.Add(new tin_nhan
                {
                    cuoc_tro_chuyen_id = nhom,
                    nguoi_gui_id = pt,
                    ma_tin_nhan_client = Guid.NewGuid(),
                    loai_tin_nhan = LoaiTinNhan.van_ban,
                    noi_dung = "t" + i,
                    thu_tu = i,
                    thu_tu_thay_doi = i,
                    ngay_gui = DateTime.UtcNow,
                });
            }

            db.Add(new thanh_vien_cuoc_tro_chuyen { cuoc_tro_chuyen_id = nhom, tai_khoan_id = moi, ngay_tham_gia = DateTime.UtcNow, thu_tu_vao = 3 });
            await db.SaveChangesAsync();
        }

        await using var q = MySqlThat.TaoDb();
        var repo = new TinNhanRepository(q);
        var dem = await repo.DLCountChuaDocNhieuAsync(cu, new[] { nhom }, default);
        Assert.Equal(5, dem[nhom]);
        var demMoi = await repo.DLCountChuaDocNhieuAsync(moi, new[] { nhom }, default);
        Assert.Equal(2, demMoi[nhom]);
        Assert.Equal(2, await repo.DLCountChuaDocAsync(nhom, moi, null, 3, default));
        Assert.Equal(5, await repo.DLCountChuaDocAsync(nhom, cu, null, 0, default));
    }
}
