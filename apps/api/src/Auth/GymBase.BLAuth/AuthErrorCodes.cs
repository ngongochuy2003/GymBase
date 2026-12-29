namespace GymBase.BLAuth;

/// <summary>
/// Mã lỗi chi tiết của nhóm Auth. Giữ mã HTTP của mã chung tương ứng trong
/// <c>GymBase.Base.Exceptions.ErrorCodes</c>. Thêm mã mới thì thêm cả vào bảng mục 4.2
/// trong docs/api/quy-uoc-response.md.
/// </summary>
public static class AuthErrorCodes
{
    /// <summary>409: thêm người dùng trùng ten_dang_nhap với một người dùng còn hiệu lực.</summary>
    public const string UserUsernameTaken = "USER_USERNAME_TAKEN";

    /// <summary>409: thêm hoặc sửa người dùng trùng email với một người dùng khác (không phân biệt hoa thường).</summary>
    public const string UserEmailTaken = "USER_EMAIL_TAKEN";

    /// <summary>422: Admin tự khóa hoặc tự đổi vai trò của chính mình (tránh mất quyền quản trị).</summary>
    public const string UserSelfLockout = "USER_SELF_LOCKOUT";

    public const string UserAdminDelete = "USER_ADMIN_DELETE";

    /// <summary>401: đúng thông tin đăng nhập nhưng tài khoản bị khóa.</summary>
    public const string AccountLocked = "AUTH_ACCOUNT_LOCKED";

    /// <summary>422: đã có kháng cáo đang chờ, hoặc tài khoản không còn bị khóa.</summary>
    public const string AppealNotAllowed = "AUTH_APPEAL_NOT_ALLOWED";

    /// <summary>409: đăng nhập Google mà email đã thuộc một tài khoản có mật khẩu (không tự liên kết theo email, ADR-0001).</summary>
    public const string EmailUsedPassword = "AUTH_EMAIL_USED_PASSWORD";

    /// <summary>401: ID token của Google không hợp lệ (sai chữ ký, aud, iss, hết hạn) hoặc chưa cấu hình client ID.</summary>
    public const string GoogleTokenInvalid = "AUTH_GOOGLE_TOKEN_INVALID";

    /// <summary>401: tài khoản Google mới chưa có email đã xác minh nên không thể tạo tài khoản GymBase.</summary>
    public const string GoogleEmailUnverified = "AUTH_GOOGLE_EMAIL_UNVERIFIED";

    /// <summary>401: đăng nhập không thành công, không nói rõ lý do để tránh lộ trạng thái tài khoản.</summary>
    public const string InvalidCredentials = "AUTH_INVALID_CREDENTIALS";

    /// <summary>401: mật khẩu đúng nhưng tài khoản bật đăng nhập hai lớp; client hỏi mã rồi gửi lại kèm <c>ma_hai_lop</c>.</summary>
    public const string TotpRequired = "AUTH_TOTP_REQUIRED";

    /// <summary>401: mã hai lớp sai, đã dùng, hết hạn hoặc nhập sai quá nhiều lần.</summary>
    public const string TotpInvalid = "AUTH_TOTP_INVALID";

    /// <summary>422: thiết lập hai lớp khi đang bật sẵn.</summary>
    public const string TotpAlreadyEnabled = "AUTH_TOTP_ALREADY_ENABLED";
}
