using GymBase.Entities.Biz;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql;

internal static class NguoiDaChan
{
    /// <summary>
    /// Những người đã chặn nhau với <paramref name="taiKhoanId"/>, cả hai chiều. Lấy trước thành danh sách vì điều kiện
    /// <c>NOT EXISTS ... OR ...</c> khiến MySQL dùng hash antijoin, mất thứ tự của index và phải sắp toàn bộ kết quả.
    /// </summary>
    public static Task<List<Guid>> LayAsync(AppDbContext db, Guid taiKhoanId, CancellationToken cancellationToken) =>
        db.Set<chan_tai_khoan>().AsNoTracking()
            .Where(c => c.nguoi_chan_id == taiKhoanId || c.nguoi_bi_chan_id == taiKhoanId)
            .Select(c => c.nguoi_chan_id == taiKhoanId ? c.nguoi_bi_chan_id : c.nguoi_chan_id)
            .ToListAsync(cancellationToken);
}
