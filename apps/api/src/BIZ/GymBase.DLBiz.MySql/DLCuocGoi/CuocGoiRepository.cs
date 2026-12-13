using GymBase.Base.Exceptions;
using GymBase.DLBiz.Contract.DLCuocGoi;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;
using MySqlConnector;

namespace GymBase.DLBiz.MySql.DLCuocGoi;

public sealed class CuocGoiRepository(AppDbContext db) : BaseRepository<cuoc_goi>(db), ICuocGoiRepository
{
    public Task<cuoc_goi?> DLFindSongAsync(Guid cuocTroChuyenId, CancellationToken cancellationToken) =>
        Set.AsNoTracking().FirstOrDefaultAsync(
            c => c.cuoc_tro_chuyen_id == cuocTroChuyenId && c.trang_thai != TrangThaiCuocGoi.ket_thuc,
            cancellationToken);

    public Task<cuoc_goi?> DLFindByClientKeyAsync(Guid nguoiGoiId, Guid maClient, CancellationToken cancellationToken) =>
        Set.AsNoTracking().FirstOrDefaultAsync(
            c => c.nguoi_goi_id == nguoiGoiId && c.ma_client == maClient,
            cancellationToken);

    public Task<bool> DLExistsDangBanAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        (from tv in Db.Set<cuoc_goi_thanh_vien>()
         join c in Set on tv.cuoc_goi_id equals c.Id
         where tv.tai_khoan_id == taiKhoanId
             && c.trang_thai != TrangThaiCuocGoi.ket_thuc
             && (tv.trang_thai == TrangThaiThanhVienCuocGoi.da_vao || tv.trang_thai == TrangThaiThanhVienCuocGoi.dang_do_chuong)
         select tv.cuoc_goi_id)
        .AnyAsync(cancellationToken);

    public Task<int> DLCountBatDauTuAsync(Guid nguoiGoiId, DateTime tuNgay, CancellationToken cancellationToken) =>
        Set.CountAsync(c => c.nguoi_goi_id == nguoiGoiId && c.ngay_tao >= tuNgay, cancellationToken);

    public async Task<IReadOnlyList<cuoc_goi>> DLGetQuaHanAsync(DateTime now, int limit, CancellationToken cancellationToken) =>
        await Set.AsNoTracking()
            .Where(c => c.trang_thai == TrangThaiCuocGoi.do_chuong && c.ngay_het_han <= now)
            .OrderBy(c => c.ngay_het_han)
            .Take(limit)
            .ToListAsync(cancellationToken);

    public async Task<bool> DLChuyenDangGoiAsync(Guid id, DateTime now, CancellationToken cancellationToken) =>
        await Set
            .Where(c => c.Id == id && c.trang_thai == TrangThaiCuocGoi.do_chuong && c.ngay_het_han > now)
            .ExecuteUpdateAsync(
                s => s.SetProperty(c => c.trang_thai, TrangThaiCuocGoi.dang_goi).SetProperty(c => c.ngay_bat_dau, now),
                cancellationToken) > 0;

    public async Task<bool> DLKetThucAsync(
        Guid id,
        TrangThaiCuocGoi tu,
        KetQuaCuocGoi ketQua,
        DateTime now,
        CancellationToken cancellationToken) =>
        await Set
            .Where(c => c.Id == id && c.trang_thai == tu)
            .ExecuteUpdateAsync(
                s => s.SetProperty(c => c.trang_thai, TrangThaiCuocGoi.ket_thuc)
                    .SetProperty(c => c.ket_qua, ketQua)
                    .SetProperty(c => c.ngay_ket_thuc, now),
                cancellationToken) > 0;

    public async Task DLThemThanhVienAsync(cuoc_goi_thanh_vien thanhVien, CancellationToken cancellationToken)
    {
        Db.Set<cuoc_goi_thanh_vien>().Add(thanhVien);
        try
        {
            await Db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (ex.InnerException is MySqlException { ErrorCode: MySqlErrorCode.DuplicateKeyEntry })
        {
            throw new ConflictException();
        }
        finally
        {
            Db.Entry(thanhVien).State = EntityState.Detached;
        }
    }

    public async Task<IReadOnlyList<cuoc_goi_thanh_vien>> DLGetThanhVienAsync(Guid cuocGoiId, CancellationToken cancellationToken) =>
        await Db.Set<cuoc_goi_thanh_vien>()
            .AsNoTracking()
            .Where(tv => tv.cuoc_goi_id == cuocGoiId)
            .ToListAsync(cancellationToken);

    public async Task<bool> DLVaoAsync(
        Guid cuocGoiId,
        Guid taiKhoanId,
        Guid? thietBiId,
        DateTime now,
        CancellationToken cancellationToken)
    {
        try
        {
            return await Db.Set<cuoc_goi_thanh_vien>()
                .Where(tv => tv.cuoc_goi_id == cuocGoiId
                    && tv.tai_khoan_id == taiKhoanId
                    && tv.trang_thai == TrangThaiThanhVienCuocGoi.dang_do_chuong)
                .ExecuteUpdateAsync(
                    s => s.SetProperty(tv => tv.trang_thai, TrangThaiThanhVienCuocGoi.da_vao)
                        .SetProperty(tv => tv.thiet_bi_id, thietBiId)
                        .SetProperty(tv => tv.ngay_vao, now),
                    cancellationToken) > 0;
        }
        catch (Exception ex) when ((ex as MySqlException ?? ex.InnerException as MySqlException)
            is { ErrorCode: MySqlErrorCode.DuplicateKeyEntry })
        {
            // Unique index tai_khoan_dang_noi: người này đã ở trong cuộc gọi khác.
            throw new ConflictException();
        }
    }

    public async Task DLKetThucThanhVienAsync(
        Guid cuocGoiId,
        TrangThaiThanhVienCuocGoi trangThaiNguoiChuaVao,
        DateTime now,
        CancellationToken cancellationToken)
    {
        var thanhVien = Db.Set<cuoc_goi_thanh_vien>().Where(tv => tv.cuoc_goi_id == cuocGoiId);
        await thanhVien
            .Where(tv => tv.trang_thai == TrangThaiThanhVienCuocGoi.da_vao)
            .ExecuteUpdateAsync(
                s => s.SetProperty(tv => tv.trang_thai, TrangThaiThanhVienCuocGoi.da_roi).SetProperty(tv => tv.ngay_roi, now),
                cancellationToken);
        await thanhVien
            .Where(tv => tv.trang_thai == TrangThaiThanhVienCuocGoi.dang_do_chuong)
            .ExecuteUpdateAsync(
                s => s.SetProperty(tv => tv.trang_thai, trangThaiNguoiChuaVao).SetProperty(tv => tv.ngay_roi, now),
                cancellationToken);
    }

    public async Task<IReadOnlyList<cuoc_goi>> DLGetDangGoiAsync(int limit, CancellationToken cancellationToken) =>
        await Set.AsNoTracking()
            .Where(c => c.trang_thai == TrangThaiCuocGoi.dang_goi)
            .OrderBy(c => c.ngay_bat_dau)
            .Take(limit)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<cuoc_goi>> DLGetSongGiuaAsync(Guid taiKhoanA, Guid taiKhoanB, CancellationToken cancellationToken) =>
        await Set.AsNoTracking()
            .Where(c => c.trang_thai != TrangThaiCuocGoi.ket_thuc
                && Db.Set<cuoc_goi_thanh_vien>().Any(tv => tv.cuoc_goi_id == c.Id && tv.tai_khoan_id == taiKhoanA)
                && Db.Set<cuoc_goi_thanh_vien>().Any(tv => tv.cuoc_goi_id == c.Id && tv.tai_khoan_id == taiKhoanB))
            .ToListAsync(cancellationToken);

    public async Task DLThemNhieuThanhVienAsync(
        IReadOnlyCollection<cuoc_goi_thanh_vien> thanhViens,
        CancellationToken cancellationToken)
    {
        Db.Set<cuoc_goi_thanh_vien>().AddRange(thanhViens);
        try
        {
            await Db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (ex.InnerException is MySqlException { ErrorCode: MySqlErrorCode.DuplicateKeyEntry })
        {
            throw new ConflictException();
        }
        finally
        {
            foreach (var tv in thanhViens)
            {
                Db.Entry(tv).State = EntityState.Detached;
            }
        }
    }

    public async Task DLThamGiaAsync(
        Guid cuocGoiId,
        Guid taiKhoanId,
        Guid? thietBiId,
        DateTime now,
        CancellationToken cancellationToken)
    {
        int soDong;
        try
        {
            soDong = await Db.Set<cuoc_goi_thanh_vien>()
                .Where(tv => tv.cuoc_goi_id == cuocGoiId && tv.tai_khoan_id == taiKhoanId)
                .ExecuteUpdateAsync(
                    s => s.SetProperty(tv => tv.trang_thai, TrangThaiThanhVienCuocGoi.da_vao)
                        .SetProperty(tv => tv.thiet_bi_id, thietBiId)
                        .SetProperty(tv => tv.ngay_vao, now)
                        .SetProperty(tv => tv.ngay_roi, (DateTime?)null)
                        .SetProperty(tv => tv.mat_ket_noi_luc, (DateTime?)null),
                    cancellationToken);
        }
        catch (Exception ex) when ((ex as MySqlException ?? ex.InnerException as MySqlException)
            is { ErrorCode: MySqlErrorCode.DuplicateKeyEntry })
        {
            // Unique index tai_khoan_dang_noi: người này đã ở trong cuộc gọi khác.
            throw new ConflictException();
        }

        if (soDong == 0)
        {
            // Chưa có dòng (người tắt chuông nhóm hoặc vào muộn). Gọi trong transaction đã khóa dòng hội thoại nên không tranh nhau.
            await DLThemThanhVienAsync(
                new cuoc_goi_thanh_vien
                {
                    cuoc_goi_id = cuocGoiId,
                    tai_khoan_id = taiKhoanId,
                    trang_thai = TrangThaiThanhVienCuocGoi.da_vao,
                    thiet_bi_id = thietBiId,
                    ngay_vao = now,
                },
                cancellationToken);
        }
    }

    public async Task<bool> DLRoiAsync(Guid cuocGoiId, Guid taiKhoanId, DateTime now, CancellationToken cancellationToken) =>
        await Db.Set<cuoc_goi_thanh_vien>()
            .Where(tv => tv.cuoc_goi_id == cuocGoiId
                && tv.tai_khoan_id == taiKhoanId
                && (tv.trang_thai == TrangThaiThanhVienCuocGoi.da_vao || tv.trang_thai == TrangThaiThanhVienCuocGoi.dang_do_chuong))
            .ExecuteUpdateAsync(
                s => s.SetProperty(tv => tv.trang_thai, TrangThaiThanhVienCuocGoi.da_roi).SetProperty(tv => tv.ngay_roi, now),
                cancellationToken) > 0;

    public async Task<bool> DLChuyenThanhVienAsync(
        Guid cuocGoiId,
        Guid taiKhoanId,
        TrangThaiThanhVienCuocGoi tu,
        TrangThaiThanhVienCuocGoi den,
        DateTime now,
        CancellationToken cancellationToken) =>
        await Db.Set<cuoc_goi_thanh_vien>()
            .Where(tv => tv.cuoc_goi_id == cuocGoiId && tv.tai_khoan_id == taiKhoanId && tv.trang_thai == tu)
            .ExecuteUpdateAsync(
                s => s.SetProperty(tv => tv.trang_thai, den).SetProperty(tv => tv.ngay_roi, now),
                cancellationToken) > 0;

    public async Task DLDungChuongAsync(Guid cuocGoiId, CancellationToken cancellationToken) =>
        await Db.Set<cuoc_goi_thanh_vien>()
            .Where(tv => tv.cuoc_goi_id == cuocGoiId && tv.trang_thai == TrangThaiThanhVienCuocGoi.dang_do_chuong)
            .ExecuteUpdateAsync(s => s.SetProperty(tv => tv.trang_thai, TrangThaiThanhVienCuocGoi.nho), cancellationToken);

    public async Task<IReadOnlyCollection<Guid>> DLGetDangNoiAsync(
        IReadOnlyCollection<Guid> taiKhoanIds,
        CancellationToken cancellationToken) =>
        await (from tv in Db.Set<cuoc_goi_thanh_vien>().AsNoTracking()
               join c in Set on tv.cuoc_goi_id equals c.Id
               where taiKhoanIds.Contains(tv.tai_khoan_id)
                   && c.trang_thai != TrangThaiCuocGoi.ket_thuc
                   && tv.trang_thai == TrangThaiThanhVienCuocGoi.da_vao
               select tv.tai_khoan_id)
        .Distinct()
        .ToListAsync(cancellationToken);

    public async Task<bool> DLSetMatKetNoiAsync(Guid cuocGoiId, Guid taiKhoanId, DateTime luc, CancellationToken cancellationToken) =>
        await Db.Set<cuoc_goi_thanh_vien>()
            .Where(tv => tv.cuoc_goi_id == cuocGoiId
                && tv.tai_khoan_id == taiKhoanId
                && tv.trang_thai == TrangThaiThanhVienCuocGoi.da_vao
                && tv.mat_ket_noi_luc == null
                && Set.Any(c => c.Id == cuocGoiId && c.trang_thai == TrangThaiCuocGoi.dang_goi))
            .ExecuteUpdateAsync(s => s.SetProperty(tv => tv.mat_ket_noi_luc, luc), cancellationToken) > 0;

    public async Task<bool> DLClearMatKetNoiAsync(Guid cuocGoiId, Guid taiKhoanId, CancellationToken cancellationToken) =>
        await Db.Set<cuoc_goi_thanh_vien>()
            .Where(tv => tv.cuoc_goi_id == cuocGoiId && tv.tai_khoan_id == taiKhoanId && tv.mat_ket_noi_luc != null)
            .ExecuteUpdateAsync(s => s.SetProperty(tv => tv.mat_ket_noi_luc, (DateTime?)null), cancellationToken) > 0;

    public async Task<IReadOnlyList<cuoc_goi_thanh_vien>> DLGetMatKetNoiQuaHanAsync(
        DateTime truocLuc,
        int limit,
        CancellationToken cancellationToken) =>
        await (from tv in Db.Set<cuoc_goi_thanh_vien>().AsNoTracking()
               join c in Set on tv.cuoc_goi_id equals c.Id
               where c.trang_thai == TrangThaiCuocGoi.dang_goi
                   && tv.trang_thai == TrangThaiThanhVienCuocGoi.da_vao
                   && tv.mat_ket_noi_luc != null
                   && tv.mat_ket_noi_luc <= truocLuc
               orderby tv.mat_ket_noi_luc
               select tv)
        .Take(limit)
        .ToListAsync(cancellationToken);
}
