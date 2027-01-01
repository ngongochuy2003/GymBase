using GymBase.Base.Entities;
using GymBase.Entities.Auth.Enums;

namespace GymBase.Entities.Auth;

/// <summary>Yêu cầu mở khóa do người bị khóa tài khoản gửi từ app.</summary>
public sealed class khang_cao : BaseAuditableEntity
{
    public Guid tai_khoan_id { get; set; }

    public string noi_dung { get; set; } = string.Empty;

    public TrangThaiKhangCao trang_thai { get; set; }

    /// <summary>Câu trả lời của Admin, người bị khóa đọc được trên app.</summary>
    public string? phan_hoi { get; set; }

    public Guid? nguoi_xu_ly_id { get; set; }

    public DateTime? ngay_xu_ly { get; set; }
}
