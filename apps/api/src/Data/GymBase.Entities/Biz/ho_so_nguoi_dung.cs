using GymBase.Entities.Biz.Enums;

namespace GymBase.Entities.Biz;

/// <summary>
/// Hồ sơ duy nhất của mỗi tài khoản. Khóa chính là tai_khoan_id nên không kế thừa BaseEntity và không dùng CRUD
/// chung; bốn cột audit khai báo và ghi bằng tay. Tài khoản chưa chọn nhóm thì chưa có dòng nào.
/// </summary>
public sealed class ho_so_nguoi_dung
{
    /// <summary>Khóa chính kiêm khóa ngoại tới tai_khoan (1-1).</summary>
    public Guid tai_khoan_id { get; set; }

    public LoaiNguoiDung loai_nguoi_dung { get; set; }

    /// <summary>Tên công khai trên hồ sơ và bài viết.</summary>
    public string ten_hien_thi { get; set; } = string.Empty;

    public string? gioi_thieu { get; set; }

    /// <summary>
    /// Ngày sinh, riêng tư: chỉ chính chủ đọc được, không xuất hiện ở hồ sơ công khai (kể cả dạng tuổi).
    /// NULL với hồ sơ tạo trước khi có cột này.
    /// </summary>
    public DateOnly? ngay_sinh { get; set; }

    /// <summary>Giới tính (danh sách cố định <see cref="GioiTinh"/>), riêng tư như <see cref="ngay_sinh"/>.</summary>
    public GioiTinh? gioi_tinh { get; set; }

    /// <summary>Ảnh đại diện, trỏ tới tep_tin.</summary>
    public Guid? anh_dai_dien_tep_tin_id { get; set; }

    /// <summary>Ảnh đại diện mới đang chờ kiểm duyệt; giữ nguyên avatar cũ hiển thị cho tới khi tệp này được duyệt.</summary>
    public Guid? anh_dai_dien_cho_duyet_tep_tin_id { get; set; }

    /// <summary>Ảnh bìa trang cá nhân, trỏ tới tep_tin.</summary>
    public Guid? anh_bia_tep_tin_id { get; set; }

    /// <summary>Tên người dùng công khai (hiện dạng <c>@ten</c>), duy nhất; NULL khi chưa đặt.</summary>
    public string? ten_nguoi_dung { get; set; }

    /// <summary>Mục tiêu cá nhân của học viên (mục danh mục <c>muc_tieu_tap_luyen</c>), mặc định riêng tư.</summary>
    public Guid? muc_tieu_tap_luyen_id { get; set; }

    /// <summary>Trình độ tập của học viên (mục danh mục <c>trinh_do_tap</c>).</summary>
    public Guid? trinh_do_tap_id { get; set; }

    /// <summary>Khu vực công khai (mục danh mục <c>khu_vuc</c>): phường/xã nếu có chọn, không thì tỉnh/thành.</summary>
    public Guid? khu_vuc_hoat_dong_id { get; set; }

    /// <summary>Liên kết mạng xã hội và website, JSON.</summary>
    public string? lien_ket { get; set; }

    /// <summary>Cho người khác xem chỉ số cơ thể và tiến độ; mặc định ẩn.</summary>
    public bool cong_khai_chi_so { get; set; }

    /// <summary>Ai được xem hồ sơ.</summary>
    public CheDoHienThi che_do_hien_thi { get; set; } = CheDoHienThi.cong_khai;

    public bool cho_phep_ket_ban { get; set; } = true;

    public bool cho_phep_theo_doi { get; set; } = true;

    /// <summary>
    /// Có giá trị khi tài khoản đã bị xóa (UTC): dòng còn lại chỉ để hiện tên ẩn danh. Bản sao của
    /// <c>tai_khoan.ngay_xoa</c> ở phía nghiệp vụ, vì nhóm Biz không đọc bảng tài khoản.
    /// </summary>
    public DateTime? ngay_xoa { get; set; }

    /// <summary>Thời điểm tạo (UTC).</summary>
    public DateTime ngay_tao { get; set; }

    /// <summary>Người tạo, ghi tên đăng nhập; null nếu do hệ thống tạo.</summary>
    public string? nguoi_tao { get; set; }

    /// <summary>Thời điểm sửa gần nhất (UTC); null nếu chưa sửa.</summary>
    public DateTime? ngay_chinh_sua { get; set; }

    /// <summary>Người sửa gần nhất.</summary>
    public string? nguoi_chinh_sua { get; set; }
}
