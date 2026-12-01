using GymBase.Base.Auth;
using GymBase.Base.Exceptions;
using GymBase.Entities.Biz;

namespace GymBase.BLBiz.BLTruyCap;

// TODO(PT): ảnh cơ thể "Chỉ mình tôi" và quyền đọc chỉ số, tiến độ khi có API của chúng (issue #53 đến #55).
/// <summary>
/// Quyền trên từng bản ghi: PT đã xác minh, người quản lý lộ trình và quyền đọc dữ liệu của học viên trong lộ trình.
/// Hàm nhận id người gọi từ nơi tin được (token, bản ghi trong DB), không bao giờ từ body request.
/// Thiết kế: docs/api/phan-quyen.md.
/// </summary>
public sealed class TruyCapService(IQuyenHanProvider quyenHan)
{
    /// <summary>Người quản lý lộ trình là người tạo. <paramref name="loTrinh"/> là bản ghi đã đọc từ database.</summary>
    public bool BLLaNguoiQuanLy(lo_trinh loTrinh, Guid taiKhoanId) => loTrinh.nguoi_tao_id == taiKhoanId;

    /// <summary>
    /// Dữ liệu của một học viên trong lộ trình: chính học viên hoặc người quản lý lộ trình đó, kể cả sau khi đóng.
    /// <paramref name="loTrinh"/> và <paramref name="hocVienId"/> lấy từ bản ghi dữ liệu trong database.
    /// </summary>
    public bool BLDuocDocDuLieu(lo_trinh loTrinh, Guid hocVienId, Guid taiKhoanId) =>
        hocVienId == taiKhoanId || BLLaNguoiQuanLy(loTrinh, taiKhoanId);

    /// <exception cref="ForbiddenException">Không phải người quản lý lộ trình.</exception>
    public void BLKiemTraNguoiQuanLy(lo_trinh loTrinh, Guid taiKhoanId)
    {
        if (!BLLaNguoiQuanLy(loTrinh, taiKhoanId))
        {
            throw new ForbiddenException("Chỉ người quản lý lộ trình xem được.");
        }
    }

    /// <exception cref="ForbiddenException"><see cref="BizErrorCodes.PtNotVerified"/>: chưa phải PT đã xác minh.</exception>
    public async Task BLKiemTraPtDaXacMinhAsync(Guid ptId, CancellationToken cancellationToken)
    {
        var quyen = await quyenHan.BLLayQuyenHanAsync(ptId, cancellationToken);
        if (!quyen.la_pt_da_xac_minh)
        {
            throw new ForbiddenException("PT chưa được xác minh nên chưa được quản lý học viên.", BizErrorCodes.PtNotVerified);
        }
    }
}
