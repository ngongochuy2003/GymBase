using GymBase.Base.Entities;
using GymBase.Entities.Biz.Enums;

namespace GymBase.Entities.Biz;

/// <summary>
/// Hội thoại: chat 1-1 hoặc Nhóm chat của một Lộ trình nhóm (<see cref="lo_trinh_id"/>). Cột ngay_cap_nhat là thời điểm
/// hoạt động gần nhất, không phải lần sửa bản ghi.
/// </summary>
public sealed class cuoc_tro_chuyen : BaseEntity
{
    public LoaiCuocTroChuyen loai_cuoc_tro_chuyen { get; set; }

    /// <summary>Hai Id tài khoản đã sắp xếp, nối bằng dấu |; unique để không tạo trùng chat 1-1.</summary>
    public string? ma_hoi_thoai_doi { get; set; }

    /// <summary>Tên Nhóm chat; null ở chat 1-1. Nhóm của lộ trình lấy tên lộ trình lúc tạo.</summary>
    public string? ten_nhom { get; set; }

    /// <summary>
    /// Lộ trình nhóm sở hữu Nhóm chat này; null ở chat 1-1. Unique: mỗi lộ trình có tối đa một Nhóm chat. Thành viên
    /// nhóm đổi theo trạng thái trong lộ trình, lộ trình đóng thì nhóm chỉ đọc.
    /// </summary>
    public Guid? lo_trinh_id { get; set; }

    /// <summary>Chưa là bạn thì hội thoại bắt đầu ở <c>dang_cho</c> (tin nhắn chờ).</summary>
    public TrangThaiHoiThoai trang_thai_hoi_thoai { get; set; } = TrangThaiHoiThoai.da_chap_nhan;

    /// <summary>Người gửi tin chờ đầu tiên; chỉ người còn lại được chấp nhận hoặc từ chối.</summary>
    public Guid? nguoi_khoi_tao_id { get; set; }

    /// <summary>Lúc chấp nhận tin nhắn chờ (UTC).</summary>
    public DateTime? ngay_chap_nhan { get; set; }

    /// <summary>
    /// Bộ đếm số thứ tự tin của hội thoại: số của tin mới nhất (0 là chưa có tin). Chỉ tăng trong transaction đã khóa
    /// dòng hội thoại; <c>DLUpdateAsync</c> không ghi cột này để bản ghi cũ không ghi đè bộ đếm.
    /// </summary>
    public long thu_tu_cuoi { get; set; }

    public DateTime ngay_tao { get; set; }

    /// <summary>Lúc có hoạt động gần nhất (UTC).</summary>
    public DateTime ngay_cap_nhat { get; set; }
}
