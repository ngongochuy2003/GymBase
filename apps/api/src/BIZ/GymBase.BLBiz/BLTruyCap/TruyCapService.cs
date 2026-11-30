using GymBase.Base.Auth;
using GymBase.Base.Exceptions;

namespace GymBase.BLBiz.BLTruyCap;

// TODO(PT): thêm kiểm tra quyền trên dữ liệu học viên theo lo_trinh_thanh_vien khi làm API lộ trình (chờ chốt các giá trị
//   của pham_vi_chia_se); nối vào các endpoint PT quản lý học viên.
/// <summary>
/// Quyền trên từng bản ghi. Hiện chỉ còn kiểm PT đã xác minh; phần theo quan hệ PT và học viên chờ API lộ trình.
/// Hàm nhận id người gọi từ nơi tin được (token, bản ghi trong DB), không bao giờ từ body request.
/// Thiết kế: docs/api/phan-quyen.md.
/// </summary>
public sealed class TruyCapService(IQuyenHanProvider quyenHan)
{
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
