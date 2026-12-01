using GymBase.DLBiz.Contract.DLNhatKyHoatDong;
using GymBase.Entities.Biz;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLNhatKyHoatDong;

/// <summary>Truy cập bảng <c>nhat_ky_hoat_dong</c>.</summary>
public sealed class NhatKyHoatDongRepository(AppDbContext db) : INhatKyHoatDongRepository
{
    public async Task<IReadOnlyList<nhat_ky_hoat_dong>> DLFindByThanhVienAsync(
        IReadOnlyCollection<Guid> thanhVienIds, DateOnly tuNgay, DateOnly denNgay, CancellationToken cancellationToken) =>
        await db.Set<nhat_ky_hoat_dong>()
            .AsNoTracking()
            .Where(n => n.lo_trinh_thanh_vien_id != null && thanhVienIds.Contains(n.lo_trinh_thanh_vien_id.Value))
            .Where(n => n.ngay_hoat_dong >= tuNgay && n.ngay_hoat_dong <= denNgay)
            .ToListAsync(cancellationToken);
}
