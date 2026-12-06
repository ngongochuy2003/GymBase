using GymBase.DLBiz.Contract.DLTheoDoi;
using GymBase.Entities.Biz;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLTheoDoi;

public sealed class TheoDoiRepository(AppDbContext db) : ITheoDoiRepository
{
    public Task<bool> DLExistsAsync(Guid nguoiTheoDoiId, Guid nguoiDuocTheoDoiId, CancellationToken cancellationToken) =>
        db.Set<theo_doi>()
            .AsNoTracking()
            .AnyAsync(
                t => t.nguoi_theo_doi_id == nguoiTheoDoiId && t.nguoi_duoc_theo_doi_id == nguoiDuocTheoDoiId,
                cancellationToken);

    public async Task DLInsertIfNotExistsAsync(
        Guid nguoiTheoDoiId,
        Guid nguoiDuocTheoDoiId,
        DateTime ngayTheoDoi,
        CancellationToken cancellationToken)
    {
        var tonTai = await DLExistsAsync(nguoiTheoDoiId, nguoiDuocTheoDoiId, cancellationToken);
        if (tonTai)
        {
            return;
        }

        var entity = new theo_doi
        {
            nguoi_theo_doi_id = nguoiTheoDoiId,
            nguoi_duoc_theo_doi_id = nguoiDuocTheoDoiId,
            ngay_theo_doi = ngayTheoDoi,
        };
        db.Set<theo_doi>().Add(entity);
        await db.SaveChangesAsync(cancellationToken);
        db.Entry(entity).State = EntityState.Detached;
    }

    public async Task<bool> DLDeleteAsync(Guid nguoiTheoDoiId, Guid nguoiDuocTheoDoiId, CancellationToken cancellationToken)
    {
        var deleted = await db.Set<theo_doi>()
            .Where(t => t.nguoi_theo_doi_id == nguoiTheoDoiId && t.nguoi_duoc_theo_doi_id == nguoiDuocTheoDoiId)
            .ExecuteDeleteAsync(cancellationToken);
        return deleted > 0;
    }

    public Task DLDeleteHaiChieuAsync(Guid taiKhoanA, Guid taiKhoanB, CancellationToken cancellationToken) =>
        db.Set<theo_doi>()
            .Where(t =>
                (t.nguoi_theo_doi_id == taiKhoanA && t.nguoi_duoc_theo_doi_id == taiKhoanB)
                || (t.nguoi_theo_doi_id == taiKhoanB && t.nguoi_duoc_theo_doi_id == taiKhoanA))
            .ExecuteDeleteAsync(cancellationToken);

    public async Task<IReadOnlyList<Guid>> DLGetDangTheoDoiIdsAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        await db.Set<theo_doi>()
            .AsNoTracking()
            .Where(t => t.nguoi_theo_doi_id == taiKhoanId)
            .OrderByDescending(t => t.ngay_theo_doi)
            .Select(t => t.nguoi_duoc_theo_doi_id)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<Guid>> DLGetNguoiTheoDoiIdsAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        await db.Set<theo_doi>()
            .AsNoTracking()
            .Where(t => t.nguoi_duoc_theo_doi_id == taiKhoanId)
            .OrderByDescending(t => t.ngay_theo_doi)
            .Select(t => t.nguoi_theo_doi_id)
            .ToListAsync(cancellationToken);
}
