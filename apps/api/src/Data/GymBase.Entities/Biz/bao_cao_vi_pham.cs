using GymBase.Base.Entities;
using GymBase.Entities.Biz.Enums;

namespace GymBase.Entities.Biz;

/// <summary>
/// Người dùng báo cáo bài đăng, bình luận, tài khoản hoặc tin nhắn.
/// </summary>
public sealed class bao_cao_vi_pham : BaseEntity
{
    public Guid nguoi_bao_cao_id { get; set; }

    public LoaiDoiTuongBaoCao loai_doi_tuong { get; set; }

    /// <summary>Đa hình, không có khóa ngoại.</summary>
    public Guid doi_tuong_id { get; set; }

    public LyDoBaoCao ly_do { get; set; }

    public string? mo_ta { get; set; }

    public TrangThaiBaoCao trang_thai { get; set; }

    /// <summary>Quản trị viên xử lý.</summary>
    public Guid? nguoi_xu_ly_id { get; set; }

    public DateTime ngay_tao { get; set; }

    public DateTime? ngay_xu_ly { get; set; }

    /// <summary>Ghi chú kết quả xử lý của quản trị viên.</summary>
    public string? ghi_chu_xu_ly { get; set; }

    /// <summary>Đánh dấu báo cáo mức độ nghiêm trọng cần ưu tiên hàng đầu và ẩn khẩn cấp.</summary>
    public bool muc_do_nghiem_trong { get; set; }

    /// <summary>JSON nội dung bị báo cáo tại lúc gửi, giữ làm bằng chứng khi nội dung bị sửa hoặc xóa.</summary>
    public string? ban_chup { get; set; }

    /// <summary>NULL khi chưa áp biện pháp nào.</summary>
    public BienPhapXuLy? bien_phap { get; set; }
}
