using GymBase.Base.Paging;
using GymBase.DLBiz.Contract.DLLichSuChinhSua;
using GymBase.Entities.Biz;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLLichSuChinhSua;

/// <summary>Truy cập bảng <c>lich_su_chinh_sua</c> trên MySQL.</summary>
public sealed class LichSuChinhSuaRepository(AppDbContext db) : BaseRepository<lich_su_chinh_sua>(db), ILichSuChinhSuaRepository
{
    public async Task<PagingResult<lich_su_chinh_sua>> DLFindAsync(
        BoLocNhatKy boLoc, PagingRequest trang, CancellationToken cancellationToken)
    {
        var query = Set.AsNoTracking()
            .Where(e => (boLoc.LoaiDoiTuong == null || e.loai_doi_tuong == boLoc.LoaiDoiTuong)
                && (boLoc.HanhDong == null || e.hanh_dong == boLoc.HanhDong)
                && (boLoc.DoiTuongId == null || e.doi_tuong_id == boLoc.DoiTuongId)
                && (boLoc.NguoiThucHienId == null || e.nguoi_thuc_hien_id == boLoc.NguoiThucHienId)
                && (boLoc.TuNgay == null || e.ngay_thuc_hien >= boLoc.TuNgay)
                && (boLoc.DenNgay == null || e.ngay_thuc_hien < boLoc.DenNgay));

        var total = await query.CountAsync(cancellationToken);
        var rows = await query
            .OrderByDescending(e => e.ngay_thuc_hien)
            .ThenByDescending(e => e.Id)
            .Skip(trang.Skip)
            .Take(trang.page_size)
            .ToListAsync(cancellationToken);
        return new PagingResult<lich_su_chinh_sua>(rows, trang.page, trang.page_size, total);
    }
}
