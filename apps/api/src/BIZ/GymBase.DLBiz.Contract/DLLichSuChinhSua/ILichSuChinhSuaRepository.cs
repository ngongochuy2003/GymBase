using GymBase.Base.Crud;
using GymBase.Base.Paging;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.DLBiz.Contract.DLLichSuChinhSua;

/// <summary>Bộ lọc màn nhật ký; ô null là không lọc. <paramref name="DenNgay"/> không tính chính mốc đó.</summary>
public sealed record BoLocNhatKy(
    LoaiDoiTuongLichSu? LoaiDoiTuong,
    HanhDongLichSu? HanhDong,
    Guid? DoiTuongId,
    Guid? NguoiThucHienId,
    DateTime? TuNgay,
    DateTime? DenNgay);

/// <summary>Truy cập bảng <c>lich_su_chinh_sua</c>. Chỉ thêm và đọc, không sửa hay xóa dòng đã ghi.</summary>
public interface ILichSuChinhSuaRepository : IBaseRepository<lich_su_chinh_sua>
{
    /// <summary>Mới nhất trước.</summary>
    Task<PagingResult<lich_su_chinh_sua>> DLFindAsync(BoLocNhatKy boLoc, PagingRequest trang, CancellationToken cancellationToken);
}
