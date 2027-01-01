using GymBase.Base.Entities;

namespace GymBase.Entities.Auth;

/// <summary>
/// Tài khoản hệ thống. Tên class trùng tên bảng <c>tai_khoan</c>, property trùng tên cột.
/// Đăng nhập được bằng email kèm mật khẩu, hoặc bằng Google (bảng <c>dang_nhap_ngoai</c>). Email là định danh (ADR-0001).
/// </summary>
public sealed class tai_khoan : BaseAuditableEntity
{
    /// <summary>Tên đăng nhập (không bắt buộc), duy nhất. Null với tài khoản tự đăng ký hoặc chỉ dùng Google.</summary>
    public string? ten_dang_nhap { get; set; }

    public string ho_ten { get; set; } = string.Empty;

    /// <summary>Email đăng nhập, định danh của tài khoản (ADR-0001); với tài khoản Google thì lấy từ Google.</summary>
    public string? email { get; set; }

    public string? so_dien_thoai { get; set; }

    /// <summary>Vai trò hệ thống, một trong <c>AppRoles</c>: Admin hoặc User.</summary>
    public string vai_tro { get; set; } = string.Empty;

    /// <summary>false khi tài khoản bị khóa.</summary>
    public bool dang_hoat_dong { get; set; } = true;

    /// <summary>Mật khẩu đã băm. Null với tài khoản chỉ dùng Google. Không bao giờ trả ra API.</summary>
    public string? mat_khau_hash { get; set; }

    /// <summary>
    /// true cho tới khi người dùng bấm một trong hai nút của màn onboarding sau lần đăng nhập đầu tiên; app dựa vào đây
    /// để hiện onboarding. Tài khoản tạo mới mặc định true.
    /// </summary>
    public bool is_dang_nhap_lan_dau { get; set; } = true;

    /// <summary>Thời điểm người dùng đồng ý Điều khoản sử dụng lúc tạo tài khoản (UTC). Null với tài khoản tạo trước khi ghi nhận hoặc do Admin tạo.</summary>
    public DateTime? ngay_dong_y_dieu_khoan { get; set; }

    /// <summary>Lý do Admin khóa tài khoản; null khi đang hoạt động hoặc khóa mà không ghi lý do.</summary>
    public string? ly_do_khoa { get; set; }

    /// <summary>Lúc bị khóa (UTC); null khi đang hoạt động.</summary>
    public DateTime? ngay_khoa { get; set; }

    /// <summary>
    /// Lúc tài khoản bị xóa (UTC). Dòng được giữ để khóa ngoại của tin nhắn, nhật ký không gãy, nhưng mọi thông tin nhận dạng đã
    /// bị xóa và không mở lại được.
    /// </summary>
    public DateTime? ngay_xoa { get; set; }

    /// <summary>
    /// Khóa bí mật TOTP đã mã hóa (đăng nhập hai lớp). Có giá trị nhưng <see cref="hai_lop_bat"/> còn false nghĩa là đang thiết
    /// lập, chưa xác nhận mã đầu tiên. Không bao giờ trả ra API.
    /// </summary>
    public string? hai_lop_bi_mat { get; set; }

    public bool hai_lop_bat { get; set; }

    /// <summary>Bước thời gian (30 giây) của mã đã dùng gần nhất; mã của bước này trở về trước không dùng lại được.</summary>
    public long? hai_lop_buoc_cuoi { get; set; }
}
