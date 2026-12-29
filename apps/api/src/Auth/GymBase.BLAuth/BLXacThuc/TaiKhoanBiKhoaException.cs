using GymBase.Base.Exceptions;

namespace GymBase.BLAuth.BLXacThuc;

/// <summary>401 <see cref="AuthErrorCodes.AccountLocked"/> kèm mã để gửi kháng cáo.</summary>
public sealed class TaiKhoanBiKhoaException(string maKhangCao) : UnauthorizedException(
    "Tài khoản của bạn đang bị khóa.",
    AuthErrorCodes.AccountLocked,
    new Dictionary<string, string[]> { ["ma_khang_cao"] = [maKhangCao] });
