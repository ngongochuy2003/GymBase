using GymBase.Entities.Biz.Enums;

namespace GymBase.Entities.Biz;

/// <summary>
/// Phần hồ sơ chỉ PT dùng, 1-1 với <see cref="ho_so_nguoi_dung"/>. Chỉ có dòng khi tài khoản từng chọn <c>pt</c> hoặc
/// <c>ca_hai</c>; đổi lại <c>hoc_vien</c> vẫn giữ dòng để không mất kết quả xác minh. Khóa chính là ho_so_id nên bốn cột
/// audit khai báo và ghi bằng tay.
/// </summary>
public sealed class ho_so_pt
{
    /// <summary>Khóa chính kiêm khóa ngoại tới ho_so_nguoi_dung, giá trị là ID tài khoản.</summary>
    public Guid ho_so_id { get; set; }

    /// <summary>Mã chuyên môn (danh mục <c>chuyen_mon_pt</c>), lưu dạng JSON.</summary>
    public List<string>? chuyen_mon { get; set; }

    public short? so_nam_kinh_nghiem { get; set; }

    public HinhThucHuanLuyen? hinh_thuc_huan_luyen { get; set; }

    public TrangThaiXacMinh trang_thai_xac_minh { get; set; }

    /// <summary>Lần Admin duyệt hoặc từ chối gần nhất (UTC).</summary>
    public DateTime? ngay_xac_minh { get; set; }

    /// <summary>Admin xử lý.</summary>
    public Guid? nguoi_xac_minh_id { get; set; }

    /// <summary>Chỉ có khi trang_thai_xac_minh là tu_choi.</summary>
    public string? ly_do_tu_choi { get; set; }

    public DateTime ngay_tao { get; set; }

    public string? nguoi_tao { get; set; }

    public DateTime? ngay_chinh_sua { get; set; }

    public string? nguoi_chinh_sua { get; set; }
}
