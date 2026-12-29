using System.Globalization;
using GymBase.Base.Auth;
using GymBase.Base.Exceptions;

namespace GymBase.BLAuth.BLXacThuc;

/// <summary>
/// Người bị khóa không có phiên đăng nhập, nên sau khi đã chứng minh đúng mật khẩu (hoặc Google, refresh token) họ nhận
/// một mã mã hóa, hạn một ngày, chỉ dùng để xem và gửi kháng cáo.
/// </summary>
public sealed class MaKhangCao(IBaoMatBiMat baoMat, TimeProvider timeProvider)
{
    private const string Loai = "khang_cao";
    private static readonly TimeSpan Han = TimeSpan.FromDays(1);

    private string Tao(Guid taiKhoanId) => baoMat.MaHoa(string.Create(
        CultureInfo.InvariantCulture, $"{Loai}|{taiKhoanId}|{timeProvider.GetUtcNow().Add(Han).ToUnixTimeSeconds()}"));

    /// <summary>Lỗi trả về khi tài khoản bị khóa; mã nằm ở <c>errors.ma_khang_cao</c>.</summary>
    public UnauthorizedException LoiBiKhoa(Guid taiKhoanId) => new TaiKhoanBiKhoaException(Tao(taiKhoanId));

    /// <returns>Id tài khoản, hoặc null nếu mã hỏng hay hết hạn.</returns>
    public Guid? Doc(string? ma)
    {
        var phan = string.IsNullOrWhiteSpace(ma) ? null : baoMat.GiaiMa(ma)?.Split('|');
        return phan is [Loai, var id, var han]
            && long.TryParse(han, CultureInfo.InvariantCulture, out var giay)
            && giay > timeProvider.GetUtcNow().ToUnixTimeSeconds()
            && Guid.TryParse(id, out var taiKhoanId)
                ? taiKhoanId
                : null;
    }
}
