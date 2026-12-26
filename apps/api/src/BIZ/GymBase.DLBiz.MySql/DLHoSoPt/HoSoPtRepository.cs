using GymBase.Base.Paging;
using GymBase.DLBiz.Contract.DLHoSoPt;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLHoSoPt;

/// <summary>Truy cập <c>ho_so_pt</c> cho màn xác minh PT trên MySQL.</summary>
public sealed class HoSoPtRepository(AppDbContext db) : IHoSoPtRepository
{
    public async Task<PagingResult<DongHoSoPt>> DLFindTheoTrangThaiAsync(
        IReadOnlyCollection<TrangThaiXacMinh> trangThais, PagingRequest trang, CancellationToken cancellationToken)
    {
        var query = from hoSo in db.Set<ho_so_nguoi_dung>().AsNoTracking()
                    join pt in db.Set<ho_so_pt>().AsNoTracking() on hoSo.tai_khoan_id equals pt.ho_so_id
                    where hoSo.loai_nguoi_dung != LoaiNguoiDung.hoc_vien && trangThais.Contains(pt.trang_thai_xac_minh)
                    select new { HoSo = hoSo, Pt = pt };

        if (trang.search is { Length: > 0 } tuKhoa)
        {
            query = query.Where(x => x.HoSo.ten_hien_thi.Contains(tuKhoa)
                || (x.HoSo.ten_nguoi_dung != null && x.HoSo.ten_nguoi_dung.Contains(tuKhoa)));
        }

        var total = await query.CountAsync(cancellationToken);
        var rows = await query
            .OrderBy(x => x.Pt.ngay_chinh_sua ?? x.Pt.ngay_tao)
            .ThenBy(x => x.Pt.ho_so_id)
            .Skip(trang.Skip)
            .Take(trang.page_size)
            .Select(x => new DongHoSoPt(x.HoSo, x.Pt, db.Set<chung_chi_pt>().Count(c => c.ho_so_id == x.Pt.ho_so_id)))
            .ToListAsync(cancellationToken);
        return new PagingResult<DongHoSoPt>(rows, trang.page, trang.page_size, total);
    }

    public async Task<bool> DLDoiTrangThaiAsync(
        Guid hoSoId,
        IReadOnlyCollection<TrangThaiXacMinh> tu,
        TrangThaiXacMinh sang,
        string? lyDo,
        Guid nguoiXacMinhId,
        DateTime luc,
        CancellationToken cancellationToken) =>
        await db.Set<ho_so_pt>()
            .Where(h => h.ho_so_id == hoSoId && tu.Contains(h.trang_thai_xac_minh))
            .ExecuteUpdateAsync(
                update => update
                    .SetProperty(h => h.trang_thai_xac_minh, sang)
                    .SetProperty(h => h.ly_do_tu_choi, lyDo)
                    .SetProperty(h => h.nguoi_xac_minh_id, nguoiXacMinhId)
                    .SetProperty(h => h.ngay_xac_minh, luc),
                cancellationToken) == 1;
}
