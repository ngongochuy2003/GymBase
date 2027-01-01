using System.Linq.Expressions;
using GymBase.Base.Paging;
using GymBase.DLBiz.Contract.DLBaoCao;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLBaoCao;

public sealed class BaoCaoViPhamRepository(AppDbContext db) : BaseRepository<bao_cao_vi_pham>(db), IBaoCaoViPhamRepository
{
    protected override IReadOnlyList<Expression<Func<bao_cao_vi_pham, string?>>> SearchColumns { get; } =
        [e => e.mo_ta, e => e.ghi_chu_xu_ly];

    protected override QueryColumns<bao_cao_vi_pham> AllowedColumns => BaoCaoViPhamQueryColumns.Allowed;

    public Task<bool> DLExistsOpenReportAsync(
        Guid nguoiBaoCaoId, LoaiDoiTuongBaoCao loaiDoiTuong, Guid doiTuongId, CancellationToken ct = default) =>
        Set.AsNoTracking().AnyAsync(
            b => b.nguoi_bao_cao_id == nguoiBaoCaoId
                 && b.loai_doi_tuong == loaiDoiTuong
                 && b.doi_tuong_id == doiTuongId
                 && (b.trang_thai == TrangThaiBaoCao.moi || b.trang_thai == TrangThaiBaoCao.dang_xu_ly),
            ct);

    public async Task<IReadOnlySet<Guid>> DLFindReportedIdsAsync(
        Guid nguoiBaoCaoId, LoaiDoiTuongBaoCao loaiDoiTuong, IReadOnlyCollection<Guid> doiTuongIds, CancellationToken ct = default) =>
        doiTuongIds.Count == 0
            ? new HashSet<Guid>()
            : (await Set.AsNoTracking()
                .Where(b => b.nguoi_bao_cao_id == nguoiBaoCaoId
                            && b.loai_doi_tuong == loaiDoiTuong
                            && doiTuongIds.Contains(b.doi_tuong_id))
                .Select(b => b.doi_tuong_id)
                .ToListAsync(ct)).ToHashSet();

    public async Task<(IReadOnlyList<bao_cao_vi_pham> Items, int Total)> DLFindForAdminAsync(
        TrangThaiBaoCao? trangThai, LoaiDoiTuongBaoCao? loaiDoiTuong, bool? chiNghiemTrong, int page, int pageSize, CancellationToken ct = default)
    {
        var query = Set.AsNoTracking().AsQueryable();
        if (trangThai.HasValue)
        {
            query = query.Where(b => b.trang_thai == trangThai.Value);
        }

        if (loaiDoiTuong.HasValue)
        {
            query = query.Where(b => b.loai_doi_tuong == loaiDoiTuong.Value);
        }

        if (chiNghiemTrong == true)
        {
            query = query.Where(b => b.muc_do_nghiem_trong);
        }

        var total = await query.CountAsync(ct);
        var items = await query
            .OrderByDescending(b => b.muc_do_nghiem_trong)
            .ThenBy(b => b.ngay_tao)
            .Skip(PagingRequest.TinhSkip(Math.Max(1, page), Math.Clamp(pageSize, 1, 100)))
            .Take(Math.Clamp(pageSize, 1, 100))
            .ToListAsync(ct);

        return (items, total);
    }
}
