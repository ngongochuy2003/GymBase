using GymBase.Base.Entities;

namespace GymBase.BLAuth.BLTaiKhoan;

/// <summary>Thông tin người dùng trả ra API. Không chứa mật khẩu.</summary>
public sealed record TaiKhoanDto(
    Guid Id,
    string? ten_dang_nhap,
    string ho_ten,
    string? email,
    string? so_dien_thoai,
    string vai_tro,
    bool dang_hoat_dong,
    DateTime ngay_tao,
    DateTime? ngay_chinh_sua,
    bool is_dang_nhap_lan_dau,
    string? ly_do_khoa = null,
    DateTime? ngay_khoa = null,
    bool hai_lop_bat = false,
    DateTime? ngay_xoa = null) : IHasId;

/// <summary>Cách xác nhận trước khi tự xóa tài khoản: nhập mật khẩu, hoặc gõ <c>XOA</c> khi tài khoản chỉ dùng Google.</summary>
public sealed record XacNhanXoaDto(bool can_mat_khau);

/// <summary>Body người dùng tự xóa tài khoản trên app.</summary>
public sealed class XoaTaiKhoanDto
{
    /// <summary>Mật khẩu hiện tại; bắt buộc với tài khoản có mật khẩu.</summary>
    public string? mat_khau { get; init; }

    /// <summary>Tài khoản chỉ dùng Google không có mật khẩu: phải gửi đúng <c>XOA</c> để xác nhận.</summary>
    public string? xac_nhan { get; init; }
}

/// <summary>Body khóa tài khoản. Quy tắc: <see cref="KhoaTaiKhoanValidator"/>.</summary>
public sealed class KhoaTaiKhoanDto
{
    /// <summary>Lý do khóa, bắt buộc; chỉ Admin xem được.</summary>
    public string ly_do { get; init; } = string.Empty;
}

/// <summary>Body khi thêm người dùng. Id, ngày tạo không nhận từ client. Quy tắc: <see cref="TaiKhoanCreateValidator"/>.</summary>
public sealed class TaiKhoanCreateDto
{
    /// <summary>Tên hiển thị phụ, không dùng để đăng nhập (ADR-0001); bỏ trống thì để null.</summary>
    public string? ten_dang_nhap { get; init; }

    /// <summary>Mật khẩu ban đầu do Admin đặt; chỉ lưu bản đã băm.</summary>
    public string mat_khau { get; init; } = string.Empty;

    public string ho_ten { get; init; } = string.Empty;

    /// <summary>Email đăng nhập, bắt buộc và duy nhất (ADR-0001).</summary>
    public string email { get; init; } = string.Empty;

    public string? so_dien_thoai { get; init; }

    public string vai_tro { get; init; } = string.Empty;
}

/// <summary>Body khi sửa người dùng. Không đổi được tên đăng nhập. Quy tắc: <see cref="TaiKhoanUpdateValidator"/>.</summary>
public sealed class TaiKhoanUpdateDto
{
    public string ho_ten { get; init; } = string.Empty;

    /// <summary>Email đăng nhập, bắt buộc và duy nhất (ADR-0001).</summary>
    public string email { get; init; } = string.Empty;

    public string? so_dien_thoai { get; init; }

    public string vai_tro { get; init; } = string.Empty;

    public bool dang_hoat_dong { get; init; } = true;
}
