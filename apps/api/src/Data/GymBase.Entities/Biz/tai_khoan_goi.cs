using GymBase.Base.Entities;

namespace GymBase.Entities.Biz;

// TODO(GOI): chưa có service đọc gói và kiểm hạn mức; làm cùng API tạo lộ trình.
/// <summary>Một lần tài khoản được dùng một gói.</summary>
public sealed class tai_khoan_goi : BaseAuditableEntity
{
    public Guid tai_khoan_id { get; set; }

    public Guid goi_dich_vu_id { get; set; }

    public DateTime ngay_bat_dau { get; set; }

    /// <summary>Null là không hết hạn.</summary>
    public DateTime? ngay_ket_thuc { get; set; }
}
