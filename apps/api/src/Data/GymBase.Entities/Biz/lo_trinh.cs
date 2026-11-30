using GymBase.Base.Entities;
using GymBase.Entities.Biz.Enums;

namespace GymBase.Entities.Biz;

/// <summary>Một lộ trình: gồm cả ăn lẫn tập, một hoặc nhiều học viên, có thể không có PT.</summary>
public sealed class lo_trinh : BaseAuditableEntity
{
    /// <summary>PT phụ trách; null là học viên tự tạo.</summary>
    public Guid? pt_id { get; set; }

    /// <summary>Người tạo, PT hoặc học viên. Khác với nguoi_tao (tên đăng nhập) của audit.</summary>
    public Guid nguoi_tao_id { get; set; }

    /// <summary>Không suy ra từ số thành viên: lộ trình nhóm có thể chỉ còn một người đồng ý.</summary>
    public LoaiLoTrinh loai_lo_trinh { get; set; }

    public string ten_lo_trinh { get; set; } = string.Empty;

    /// <summary>Ghi chú cho học viên.</summary>
    public string? mo_ta { get; set; }

    /// <summary>Mục trong danh mục <c>muc_tieu_tap_luyen</c>.</summary>
    public Guid? muc_tieu_id { get; set; }

    public Guid? anh_bia_tep_tin_id { get; set; }

    public DateOnly ngay_bat_dau { get; set; }

    /// <summary>Phải không nhỏ hơn ngay_bat_dau.</summary>
    public DateOnly? ngay_ket_thuc { get; set; }

    /// <summary>Tăng khi sửa nội dung đã áp dụng.</summary>
    public int phien_ban { get; set; }

    public TrangThaiLoTrinh trang_thai { get; set; }

    /// <summary>Bắt buộc khi PT đóng sớm.</summary>
    public string? ly_do_dong { get; set; }

    public Guid? nguoi_dong_id { get; set; }

    /// <summary>Lúc đóng thực tế (UTC), có thể sớm hơn ngay_ket_thuc.</summary>
    public DateTime? ngay_dong { get; set; }
}
