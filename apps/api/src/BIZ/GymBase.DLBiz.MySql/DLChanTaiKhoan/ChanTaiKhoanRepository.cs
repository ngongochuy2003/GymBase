using GymBase.DLBiz.Contract.DLChanTaiKhoan;
using GymBase.Entities.Biz;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLChanTaiKhoan;

public sealed class ChanTaiKhoanRepository(AppDbContext db) : IChanTaiKhoanRepository
{
    public Task<bool> DLExistsAsync(Guid nguoiChanId, Guid nguoiBiChanId, CancellationToken cancellationToken) =>
        db.Set<chan_tai_khoan>()
            .AsNoTracking()
            .AnyAsync(c => c.nguoi_chan_id == nguoiChanId && c.nguoi_bi_chan_id == nguoiBiChanId, cancellationToken);

    public Task<bool> DLExistsHaiChieuAsync(Guid taiKhoanA, Guid taiKhoanB, CancellationToken cancellationToken) =>
        db.Set<chan_tai_khoan>()
            .AsNoTracking()
            .AnyAsync(
                c => (c.nguoi_chan_id == taiKhoanA && c.nguoi_bi_chan_id == taiKhoanB)
                    || (c.nguoi_chan_id == taiKhoanB && c.nguoi_bi_chan_id == taiKhoanA),
                cancellationToken);

    public async Task<IReadOnlySet<Guid>> DLGetBiChanTrongAsync(
        Guid taiKhoanId,
        IReadOnlyCollection<Guid> doiPhuongIds,
        CancellationToken cancellationToken)
    {
        if (doiPhuongIds.Count == 0)
        {
            return new HashSet<Guid>();
        }

        var cap = await db.Set<chan_tai_khoan>()
            .AsNoTracking()
            .Where(c => (c.nguoi_chan_id == taiKhoanId && doiPhuongIds.Contains(c.nguoi_bi_chan_id))
                || (c.nguoi_bi_chan_id == taiKhoanId && doiPhuongIds.Contains(c.nguoi_chan_id)))
            .Select(c => new { c.nguoi_chan_id, c.nguoi_bi_chan_id })
            .ToListAsync(cancellationToken);

        return cap.Select(c => c.nguoi_chan_id == taiKhoanId ? c.nguoi_bi_chan_id : c.nguoi_chan_id).ToHashSet();
    }

    public async Task DLInsertIfNotExistsAsync(
        Guid nguoiChanId,
        Guid nguoiBiChanId,
        DateTime ngayChan,
        CancellationToken cancellationToken)
    {
        var tonTai = await DLExistsAsync(nguoiChanId, nguoiBiChanId, cancellationToken);
        if (tonTai)
        {
            return;
        }

        var entity = new chan_tai_khoan
        {
            nguoi_chan_id = nguoiChanId,
            nguoi_bi_chan_id = nguoiBiChanId,
            ngay_chan = ngayChan,
        };
        db.Set<chan_tai_khoan>().Add(entity);
        await db.SaveChangesAsync(cancellationToken);
        db.Entry(entity).State = EntityState.Detached;
    }

    public async Task<bool> DLDeleteAsync(Guid nguoiChanId, Guid nguoiBiChanId, CancellationToken cancellationToken)
    {
        var deleted = await db.Set<chan_tai_khoan>()
            .Where(c => c.nguoi_chan_id == nguoiChanId && c.nguoi_bi_chan_id == nguoiBiChanId)
            .ExecuteDeleteAsync(cancellationToken);
        return deleted > 0;
    }

    public async Task<IReadOnlyList<Guid>> DLGetDaChanIdsAsync(Guid nguoiChanId, CancellationToken cancellationToken) =>
        await db.Set<chan_tai_khoan>()
            .AsNoTracking()
            .Where(c => c.nguoi_chan_id == nguoiChanId)
            .OrderByDescending(c => c.ngay_chan)
            .Select(c => c.nguoi_bi_chan_id)
            .ToListAsync(cancellationToken);
}
