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

    public async Task<IReadOnlyDictionary<Guid, tin_nhan>> DLGetTinCuoiNhieuAsync(
        IReadOnlyCollection<Guid> cuocTroChuyenIds,
        CancellationToken cancellationToken)
    {
        if (cuocTroChuyenIds.Count == 0)
        {
            return new Dictionary<Guid, tin_nhan>();
        }

        var chuaXoa = Set.Where(t => cuocTroChuyenIds.Contains(t.cuoc_tro_chuyen_id) && t.ngay_xoa == null);
        var rows = await chuaXoa
            .Where(t => t.ngay_gui == chuaXoa
                .Where(x => x.cuoc_tro_chuyen_id == t.cuoc_tro_chuyen_id)
                .Max(x => x.ngay_gui))
            .AsNoTracking()
            .ToListAsync(cancellationToken);

        // Trùng mốc ngay_gui thì lấy tin có Id lớn nhất (UUIDv7 tăng dần).
        return rows
            .GroupBy(t => t.cuoc_tro_chuyen_id)
            .ToDictionary(g => g.Key, g => g.OrderByDescending(t => t.Id).First());
    }

    public async Task<IReadOnlyDictionary<Guid, int>> DLCountChuaDocNhieuAsync(
        Guid taiKhoanId,
        IReadOnlyCollection<Guid> cuocTroChuyenIds,
        CancellationToken cancellationToken)
    {
        if (cuocTroChuyenIds.Count == 0)
        {
            return new Dictionary<Guid, int>();
        }

        var rows = await (
                from t in Set.AsNoTracking()
                join tv in Db.Set<thanh_vien_cuoc_tro_chuyen>().AsNoTracking()
                    on t.cuoc_tro_chuyen_id equals tv.cuoc_tro_chuyen_id
                where tv.tai_khoan_id == taiKhoanId
                    && cuocTroChuyenIds.Contains(t.cuoc_tro_chuyen_id)
                    && t.nguoi_gui_id != taiKhoanId
                    && t.ngay_xoa == null
                    && (tv.ngay_doc_den == null || t.ngay_gui > tv.ngay_doc_den)
                group t by t.cuoc_tro_chuyen_id into g
                select new { Id = g.Key, So = g.Count() })
            .ToListAsync(cancellationToken);

        return rows.ToDictionary(r => r.Id, r => r.So);
    }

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
