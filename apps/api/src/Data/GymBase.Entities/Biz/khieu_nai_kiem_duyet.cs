using GymBase.Base.Entities;
using GymBase.Entities.Biz.Enums;

namespace GymBase.Entities.Biz;

/// <summary>
/// Yêu cầu xem xét lại (khiếu nại) của chủ tệp khi nội dung bị từ chối hoặc gỡ bỏ.
/// </summary>
public sealed class khieu_nai_kiem_duyet : BaseEntity
{
    public Guid tep_tin_id { get; set; }

    public Guid nguoi_khieu_nai_id { get; set; }

    public string ly_do { get; set; } = string.Empty;

    public TrangThaiKhieuNai trang_thai { get; set; } = TrangThaiKhieuNai.moi;

    public Guid? nguoi_xu_ly_id { get; set; }

    public string? ghi_chu_xu_ly { get; set; }

    public DateTime ngay_tao { get; set; }

    public DateTime? ngay_xu_ly { get; set; }
}
