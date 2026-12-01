using GymBase.Base.Exceptions;
using GymBase.DLBiz.Contract.DLNhatKyHoatDong;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;
using MySqlConnector;

namespace GymBase.DLBiz.MySql.DLNhatKyHoatDong;

/// <summary>Truy cập bảng <c>nhat_ky_hoat_dong</c>.</summary>
public sealed class NhatKyHoatDongRepository(AppDbContext db) : INhatKyHoatDongRepository
{
    public async Task<IReadOnlyList<nhat_ky_hoat_dong>> DLFindByThanhVienAsync(
        IReadOnlyCollection<Guid> thanhVienIds, DateOnly tuNgay, DateOnly denNgay, CancellationToken cancellationToken) =>
        await db.Set<nhat_ky_hoat_dong>()
            .AsNoTracking()
            .Where(n => n.lo_trinh_thanh_vien_id != null && thanhVienIds.Contains(n.lo_trinh_thanh_vien_id.Value))
            .Where(n => n.ngay_hoat_dong >= tuNgay && n.ngay_hoat_dong <= denNgay)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<nhat_ky_hoat_dong>> DLFindByIdsAsync(
        IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken) =>
        await db.Set<nhat_ky_hoat_dong>().AsNoTracking().Where(n => ids.Contains(n.Id)).ToListAsync(cancellationToken);

    public async Task<(IReadOnlyList<nhat_ky_hoat_dong> Trang, int Tong)> DLFindChoDuyetAsync(
        IReadOnlyCollection<Guid> thanhVienIds, int skip, int take, CancellationToken cancellationToken)
    {
        var choDuyet = db.Set<nhat_ky_hoat_dong>()
            .AsNoTracking()
            .Where(n => n.trang_thai == TrangThaiNhatKy.cho_kiem_tra
                && n.lo_trinh_thanh_vien_id != null
                && thanhVienIds.Contains(n.lo_trinh_thanh_vien_id.Value));
        var tong = await choDuyet.CountAsync(cancellationToken);
        var trang = await choDuyet
            .OrderBy(n => n.thoi_gian_thuc_hien)
            .ThenBy(n => n.Id)
            .Skip(skip)
            .Take(take)
            .ToListAsync(cancellationToken);
        return (trang, tong);
    }

    public async Task DLInsertAsync(nhat_ky_hoat_dong nhatKy, CancellationToken cancellationToken)
    {
        db.Add(nhatKy);
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (ex.InnerException is MySqlException { ErrorCode: MySqlErrorCode.DuplicateKeyEntry })
        {
            throw new ConflictException();
        }
        finally
        {
            db.Entry(nhatKy).State = EntityState.Detached;
        }
    }

    public Task DLDeleteAsync(Guid id, CancellationToken cancellationToken) =>
        db.Set<nhat_ky_hoat_dong>().Where(n => n.Id == id).ExecuteDeleteAsync(cancellationToken);

    public Task<bool> DLUpdateAsync(
        nhat_ky_hoat_dong nhatKy, nhat_ky_hoat_dong banDaDoc, lich_su_chinh_sua lichSu, CancellationToken cancellationToken)
    {
        // EnableRetryOnFailure: transaction phải nằm trong execution strategy (xem HoSoNguoiDungRepository).
        var strategy = db.Database.CreateExecutionStrategy();
        return strategy.ExecuteAsync(async () =>
        {
            db.ChangeTracker.Clear();
            await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);

            var soDong = await db.Set<nhat_ky_hoat_dong>()
                .Where(n => n.Id == nhatKy.Id && n.phien_ban == banDaDoc.phien_ban && n.trang_thai == banDaDoc.trang_thai)
                .ExecuteUpdateAsync(
                    update => update
                        .SetProperty(n => n.ket_qua, nhatKy.ket_qua)
                        .SetProperty(n => n.noi_dung, nhatKy.noi_dung)
                        .SetProperty(n => n.chi_tiet, nhatKy.chi_tiet)
                        .SetProperty(n => n.trang_thai, nhatKy.trang_thai)
                        .SetProperty(n => n.phien_ban, nhatKy.phien_ban)
                        .SetProperty(n => n.nguoi_danh_gia_id, nhatKy.nguoi_danh_gia_id)
                        .SetProperty(n => n.nhan_xet, nhatKy.nhan_xet)
                        .SetProperty(n => n.ngay_danh_gia, nhatKy.ngay_danh_gia)
                        .SetProperty(n => n.ngay_chinh_sua, nhatKy.ngay_chinh_sua)
                        .SetProperty(n => n.nguoi_chinh_sua, nhatKy.nguoi_chinh_sua),
                    cancellationToken);
            if (soDong == 0)
            {
                return false;
            }

            db.Add(lichSu);
            await db.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return true;
        });
    }
}
