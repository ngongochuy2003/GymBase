using GymBase.DLBiz.Contract.DLNhatKyHoatDong;
using GymBase.Entities.Biz;

namespace GymBase.TestDoubles;

/// <summary>Repository nhật ký hoạt động giả cho test.</summary>
public sealed class InMemoryNhatKyHoatDongRepository(InMemoryStore<nhat_ky_hoat_dong> store) : INhatKyHoatDongRepository
{
    public Task<IReadOnlyList<nhat_ky_hoat_dong>> DLFindByThanhVienAsync(
        IReadOnlyCollection<Guid> thanhVienIds, DateOnly tuNgay, DateOnly denNgay, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<nhat_ky_hoat_dong>>(store.All()
            .Where(n => n.lo_trinh_thanh_vien_id is { } id && thanhVienIds.Contains(id))
            .Where(n => n.ngay_hoat_dong >= tuNgay && n.ngay_hoat_dong <= denNgay)
            .ToList());
}
