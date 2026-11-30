using GymBase.Entities.Biz;

namespace GymBase.DLBiz.Contract.DLLoTrinh;

/// <summary>Đọc và ghi nháp tạo lộ trình, mỗi người một nháp. Xóa nháp lúc tạo lộ trình nằm ở <see cref="ILoTrinhRepository"/>.</summary>
public interface ILoTrinhNhapRepository
{
    Task<lo_trinh_nhap?> DLFindByNguoiTaoAsync(Guid nguoiTaoId, CancellationToken cancellationToken);

    Task DLInsertAsync(lo_trinh_nhap nhap, CancellationToken cancellationToken);

    Task DLUpdateAsync(lo_trinh_nhap nhap, CancellationToken cancellationToken);

    /// <summary>Không có nháp thì không làm gì.</summary>
    Task DLDeleteByNguoiTaoAsync(Guid nguoiTaoId, CancellationToken cancellationToken);
}
