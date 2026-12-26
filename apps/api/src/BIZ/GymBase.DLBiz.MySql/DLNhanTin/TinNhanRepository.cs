using GymBase.DLBiz.Contract.DLNhanTin;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLNhanTin;

public sealed class TinNhanRepository(AppDbContext db) : BaseRepository<tin_nhan>(db), ITinNhanRepository
{
    public async Task<IReadOnlyList<tin_nhan>> DLFindByIdsAsync(
        IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken) =>
        await Set.AsNoTracking().Where(t => ids.Contains(t.Id)).ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<cam_xuc_tin_nhan>> DLGetCamXucAsync(
        IReadOnlyCollection<Guid> tinNhanIds, CancellationToken cancellationToken) =>
        await Db.Set<cam_xuc_tin_nhan>().AsNoTracking()
            .Where(c => tinNhanIds.Contains(c.tin_nhan_id))
            .ToListAsync(cancellationToken);

    public async Task DLSetCamXucAsync(
        Guid tinNhanId, Guid taiKhoanId, string? camXuc, DateTime ngayTao, CancellationToken cancellationToken)
    {
        var daCo = await Db.Set<cam_xuc_tin_nhan>().FindAsync([tinNhanId, taiKhoanId], cancellationToken);
        if (camXuc is null)
        {
            if (daCo is not null)
            {
                Db.Remove(daCo);
            }
        }
        else if (daCo is null)
        {
            Db.Add(new cam_xuc_tin_nhan { tin_nhan_id = tinNhanId, tai_khoan_id = taiKhoanId, cam_xuc = camXuc, ngay_tao = ngayTao });
        }
        else
        {
            daCo.cam_xuc = camXuc;
            daCo.ngay_tao = ngayTao;
        }

        await Db.SaveChangesAsync(cancellationToken);
    }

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
        long? truocThuTu,
        long thuTuVao,
        CancellationToken cancellationToken)
    {
        var query = Set.AsNoTracking()
            .Where(t => t.cuoc_tro_chuyen_id == cuocTroChuyenId && t.thu_tu > thuTuVao);

        if (truocThuTu.HasValue)
        {
            query = query.Where(t => t.thu_tu < truocThuTu.Value);
        }

        var rows = await query
            .OrderByDescending(t => t.thu_tu)
            .Take(Math.Clamp(limit, 1, 100))
            .ToListAsync(cancellationToken);

        rows.Reverse();
        return rows;
    }

    public async Task<IReadOnlyList<tin_nhan>> DLGetTepAnhVideoAsync(
        Guid cuocTroChuyenId,
        int limit,
        long? truocThuTu,
        long thuTuVao,
        CancellationToken cancellationToken)
    {
        var query = Set.AsNoTracking()
            .Where(t => t.cuoc_tro_chuyen_id == cuocTroChuyenId
                && t.thu_tu > thuTuVao
                && t.ngay_xoa == null
                && t.tep_tin_id != null
                && (t.loai_tep == LoaiTepTinNhan.anh || t.loai_tep == LoaiTepTinNhan.video));
        if (truocThuTu.HasValue)
        {
            query = query.Where(t => t.thu_tu < truocThuTu.Value);
        }

        return await query
            .OrderByDescending(t => t.thu_tu)
            .Take(Math.Clamp(limit, 1, 100))
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<tin_nhan>> DLGetThayDoiAsync(
        Guid cuocTroChuyenId,
        long sau,
        long thuTuVao,
        int limit,
        CancellationToken cancellationToken) =>
        await Set.AsNoTracking()
            .Where(t => t.cuoc_tro_chuyen_id == cuocTroChuyenId && t.thu_tu_thay_doi > sau && t.thu_tu > thuTuVao)
            .OrderBy(t => t.thu_tu_thay_doi)
            .Take(Math.Max(limit, 1))
            .ToListAsync(cancellationToken);

    public Task<tin_nhan?> DLFindTinCuoiAsync(Guid cuocTroChuyenId, CancellationToken cancellationToken) =>
        Set.AsNoTracking()
            .Where(t => t.cuoc_tro_chuyen_id == cuocTroChuyenId)
            .OrderByDescending(t => t.thu_tu)
            .FirstOrDefaultAsync(cancellationToken);

    public async Task<IReadOnlyDictionary<Guid, tin_nhan>> DLGetTinCuoiNhieuAsync(
        IReadOnlyCollection<Guid> cuocTroChuyenIds,
        CancellationToken cancellationToken)
    {
        if (cuocTroChuyenIds.Count == 0)
        {
            return new Dictionary<Guid, tin_nhan>();
        }

        var tatCa = Set.Where(t => cuocTroChuyenIds.Contains(t.cuoc_tro_chuyen_id));
        var rows = await tatCa
            .Where(t => t.thu_tu == tatCa
                .Where(x => x.cuoc_tro_chuyen_id == t.cuoc_tro_chuyen_id)
                .Max(x => x.thu_tu))
            .AsNoTracking()
            .ToListAsync(cancellationToken);

        // thu_tu unique theo hội thoại nên mỗi hội thoại đúng một dòng.
        return rows.ToDictionary(t => t.cuoc_tro_chuyen_id);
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
                    && t.thu_tu > tv.thu_tu_vao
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

    public Task<int> DLCountGuiTuAsync(Guid nguoiGuiId, DateTime tuNgay, CancellationToken cancellationToken) =>
        Set.AsNoTracking().CountAsync(t => t.nguoi_gui_id == nguoiGuiId && t.ngay_gui >= tuNgay, cancellationToken);

    public Task<int> DLCountChuaDocAsync(
        Guid cuocTroChuyenId,
        Guid taiKhoanId,
        DateTime? ngayDocDen,
        long thuTuVao,
        CancellationToken cancellationToken)
    {
        var query = Set.AsNoTracking()
            .Where(t => t.cuoc_tro_chuyen_id == cuocTroChuyenId
                && t.thu_tu > thuTuVao
                && t.nguoi_gui_id != taiKhoanId
                && t.ngay_xoa == null);

        if (ngayDocDen.HasValue)
        {
            query = query.Where(t => t.ngay_gui > ngayDocDen.Value);
        }

        return query.CountAsync(cancellationToken);
    }
}
