using GymBase.Base.Auth;
using GymBase.DLBiz.Contract.DLHoSoNguoiDung;

namespace GymBase.BLBiz.BLNguoiDung;

/// <summary>
/// Tên để gọi một người trong thông báo, tin nhắn và cuộc gọi gửi cho người khác: ưu tiên tên trên hồ sơ,
/// chưa lập hồ sơ thì họ tên lúc đăng ký tài khoản.
/// </summary>
public sealed class TenNguoiDungService(IHoSoNguoiDungRepository hoSos, ITaiKhoanHoTenProvider hoTens)
{
    private const string TenMacDinh = "Một người dùng";

    public async Task<string> BLDocTenAsync(Guid taiKhoanId, CancellationToken cancellationToken)
    {
        var tenHoSo = (await hoSos.DLFindByTaiKhoanIdAsync(taiKhoanId, cancellationToken))?.ten_hien_thi;
        if (!string.IsNullOrWhiteSpace(tenHoSo))
        {
            return tenHoSo;
        }

        var hoTen = await hoTens.BLDocHoTenAsync(taiKhoanId, cancellationToken);
        return string.IsNullOrWhiteSpace(hoTen) ? TenMacDinh : hoTen.Trim();
    }
}
