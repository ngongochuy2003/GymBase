using GymBase.DLBiz.Contract.DLNhanTin;
using GymBase.Entities.Biz;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLNhanTin;

public sealed class TinNhanRepository(AppDbContext db) : BaseRepository<tin_nhan>(db), ITinNhanRepository
{
    public Task<tin_nhan?> DLFindByClientKeyAsync(
        Guid nguoiGuiId,
        Guid maTinNhanClient,
        CancellationToken cancellationToken) =>
        Set.AsNoTracking()
            .FirstOrDefaultAsync(
                t => t.nguoi_gui_id == nguoiGuiId && t.ma_tin_nhan_client == maTinNhanClient,
                cancellationToken);

    public async Task<IReadOnlyList<tin_nhan>> DLGetTheoCuocTroChuyenAsync(
        Guid cuocTroChuyenId,
        int limit,
        DateTime? truocNgay,
        CancellationToken cancellationToken)
    {
        var query = Set.AsNoTracking()
            .Where(t => t.cuoc_tro_chuyen_id == cuocTroChuyenId && t.ngay_xoa == null);

        if (truocNgay.HasValue)
        {
            query = query.Where(t => t.ngay_gui < truocNgay.Value);
        }

        var rows = await query
            .OrderByDescending(t => t.ngay_gui)
            .Take(Math.Clamp(limit, 1, 100))
            .ToListAsync(cancellationToken);

        rows.Reverse();
        return rows;
    }

    public Task<tin_nhan?> DLFindTinCuoiAsync(Guid cuocTroChuyenId, CancellationToken cancellationToken) =>
        Set.AsNoTracking()
            .Where(t => t.cuoc_tro_chuyen_id == cuocTroChuyenId && t.ngay_xoa == null)
            .OrderByDescending(t => t.ngay_gui)
            .FirstOrDefaultAsync(cancellationToken);

    public Task<int> DLCountCuaNguoiGuiAsync(
        Guid cuocTroChuyenId,
        Guid nguoiGuiId,
        CancellationToken cancellationToken) =>
        Set.AsNoTracking()
            .CountAsync(
                t => t.cuoc_tro_chuyen_id == cuocTroChuyenId && t.nguoi_gui_id == nguoiGuiId && t.ngay_xoa == null,
                cancellationToken);

    public Task<int> DLCountChuaDocAsync(
        Guid cuocTroChuyenId,
        Guid taiKhoanId,
        DateTime? ngayDocDen,
        CancellationToken cancellationToken)
    {
        var query = Set.AsNoTracking()
            .Where(t => t.cuoc_tro_chuyen_id == cuocTroChuyenId
                && t.nguoi_gui_id != taiKhoanId
                && t.ngay_xoa == null);

        if (ngayDocDen.HasValue)
        {
            query = query.Where(t => t.ngay_gui > ngayDocDen.Value);
        }

        return query.CountAsync(cancellationToken);
    }
}
