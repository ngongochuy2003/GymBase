using GymBase.Base.Paging;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLLoTrinh;

/// <summary>Danh sách lộ trình cho Admin trên MySQL.</summary>
public sealed class LoTrinhQuanTriRepository(AppDbContext db) : ILoTrinhQuanTriRepository
{
    public async Task<PagingResult<DongLoTrinhQuanTri>> DLFindAsync(
        TrangThaiLoTrinh? trangThai, LoaiLoTrinh? loai, bool? coPt, PagingRequest trang, CancellationToken cancellationToken)
    {
        var query = db.Set<lo_trinh>().AsNoTracking()
            .Where(l => (trangThai == null || l.trang_thai == trangThai)
                && (loai == null || l.loai_lo_trinh == loai)
                && (coPt == null || (l.pt_id != null) == coPt));
        if (trang.search is { Length: > 0 } tuKhoa)
        {
            query = query.Where(l => l.ten_lo_trinh.Contains(tuKhoa));
        }

        var thanhVien = db.Set<lo_trinh_thanh_vien>();
        var total = await query.CountAsync(cancellationToken);
        var rows = await query
            .OrderByDescending(l => l.ngay_tao)
            .ThenByDescending(l => l.Id)
            .Skip(trang.Skip)
            .Take(trang.page_size)
            .Select(l => new DongLoTrinhQuanTri(
                l,
                thanhVien.Count(t => t.lo_trinh_id == l.Id && t.trang_thai == TrangThaiThanhVien.tham_gia),
                thanhVien.Count(t => t.lo_trinh_id == l.Id && t.trang_thai == TrangThaiThanhVien.cho_chap_nhan)))
            .ToListAsync(cancellationToken);
        return new PagingResult<DongLoTrinhQuanTri>(rows, trang.page, trang.page_size, total);
    }
}
