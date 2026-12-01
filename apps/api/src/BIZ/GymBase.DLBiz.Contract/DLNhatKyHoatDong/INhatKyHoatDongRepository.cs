using GymBase.Entities.Biz;

namespace GymBase.DLBiz.Contract.DLNhatKyHoatDong;

/// <summary>Truy cập bảng <c>nhat_ky_hoat_dong</c> (check-in bữa ăn và buổi tập).</summary>
public interface INhatKyHoatDongRepository
{
    /// <summary>Nhật ký của các thành viên có ngày hoạt động trong khoảng, tính cả hai đầu.</summary>
    Task<IReadOnlyList<nhat_ky_hoat_dong>> DLFindByThanhVienAsync(
        IReadOnlyCollection<Guid> thanhVienIds, DateOnly tuNgay, DateOnly denNgay, CancellationToken cancellationToken);
}
