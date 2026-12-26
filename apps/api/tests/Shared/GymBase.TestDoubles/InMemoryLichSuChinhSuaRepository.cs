using GymBase.Base.Paging;
using GymBase.DLBiz.Contract.DLLichSuChinhSua;
using GymBase.Entities.Biz;

namespace GymBase.TestDoubles;

/// <summary>Repository nhật ký quản trị giả cho test.</summary>
public sealed class InMemoryLichSuChinhSuaRepository(InMemoryStore<lich_su_chinh_sua> store)
    : InMemoryBaseRepository<lich_su_chinh_sua>(store), ILichSuChinhSuaRepository
{
    public Task<PagingResult<lich_su_chinh_sua>> DLFindAsync(
        BoLocNhatKy boLoc, PagingRequest trang, CancellationToken cancellationToken)
    {
        var rows = Store.All()
            .Where(e => boLoc.LoaiDoiTuong is null || e.loai_doi_tuong == boLoc.LoaiDoiTuong)
            .Where(e => boLoc.HanhDong is null || e.hanh_dong == boLoc.HanhDong)
            .Where(e => boLoc.DoiTuongId is null || e.doi_tuong_id == boLoc.DoiTuongId)
            .Where(e => boLoc.NguoiThucHienId is null || e.nguoi_thuc_hien_id == boLoc.NguoiThucHienId)
            .Where(e => boLoc.TuNgay is null || e.ngay_thuc_hien >= boLoc.TuNgay)
            .Where(e => boLoc.DenNgay is null || e.ngay_thuc_hien < boLoc.DenNgay)
            .OrderByDescending(e => e.ngay_thuc_hien)
            .ToList();
        return Task.FromResult(new PagingResult<lich_su_chinh_sua>(
            rows.Skip(trang.Skip).Take(trang.page_size).ToList(), trang.page, trang.page_size, rows.Count));
    }
}
