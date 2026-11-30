using GymBase.Base.Entities;
using GymBase.Entities.Biz.Enums;

namespace GymBase.Entities.Biz;

/// <summary>
/// Lịch lặp của một nhiệm vụ trong lộ trình. Sửa lịch thì đóng dòng cũ (<see cref="hieu_luc_den"/>) và tạo dòng mới.
/// </summary>
public sealed class lich_nhiem_vu : BaseAuditableEntity
{
    public Guid lo_trinh_id { get; set; }

    public LoaiNhiemVu loai_nhiem_vu { get; set; }

    public string tieu_de { get; set; } = string.Empty;

    /// <summary>Giờ địa phương của lộ trình.</summary>
    public TimeOnly gio_du_kien { get; set; }

    /// <summary>Các thứ lặp lại, số 1 đến 7, lưu dạng JSON.</summary>
    public List<int> cac_thu_trong_tuan { get; set; } = [];

    /// <summary>Múi giờ IANA, ví dụ Asia/Ho_Chi_Minh.</summary>
    public string mui_gio { get; set; } = string.Empty;

    /// <summary>JSON: khẩu phần dự kiến hoặc danh sách bài tập.</summary>
    public string chi_tiet { get; set; } = "{}";

    public bool co_nhac { get; set; }

    /// <summary>0 là đúng giờ.</summary>
    public int nhac_truoc_phut { get; set; }

    public TrangThaiNhiemVu trang_thai { get; set; }

    /// <summary>Tuần thứ mấy của lộ trình mà dòng này áp dụng; null là không gắn một tuần cụ thể.</summary>
    public int? tuan { get; set; }

    /// <summary>Lặp cách mấy tuần, ví dụ 2 là hai tuần một lần.</summary>
    public int chu_ky_tuan { get; set; } = 1;

    public DateOnly hieu_luc_tu { get; set; }

    /// <summary>Null là còn dùng.</summary>
    public DateOnly? hieu_luc_den { get; set; }
}
