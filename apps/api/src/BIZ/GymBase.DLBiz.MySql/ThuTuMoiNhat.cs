using GymBase.DLBiz.Contract;
using GymBase.Entities.Biz;

namespace GymBase.DLBiz.MySql;

/// <summary>Thứ tự "mới nhất trước" dùng chung cho các danh sách tải theo con trỏ (bảng tin, tìm kiếm).</summary>
internal static class ThuTuMoiNhat
{
    /// <summary>
    /// Các bài đứng sau <paramref name="sau"/>. Điều kiện <c>&lt;=</c> thừa về logic nhưng cho MySQL biết điểm bắt đầu đọc
    /// trên chỉ mục.
    /// </summary>
    public static IQueryable<bai_viet> CuHon(this IQueryable<bai_viet> query, ConTroBaiViet sau) =>
        query.Where(p => p.ngay_dang <= sau.ngay_dang
            && (p.ngay_dang < sau.ngay_dang || p.Id.CompareTo(sau.id) > 0));

    /// <summary>
    /// Id tăng dần khi trùng ngày để thứ tự khớp index <c>(trang_thai, ngay_dang DESC)</c>: MySQL đọc theo index và dừng khi đủ,
    /// không phải gom hết bài khớp rồi sắp.
    /// </summary>
    public static IOrderedQueryable<bai_viet> MoiNhatTruoc(this IQueryable<bai_viet> query) =>
        query.OrderByDescending(p => p.ngay_dang).ThenBy(p => p.Id);
}
