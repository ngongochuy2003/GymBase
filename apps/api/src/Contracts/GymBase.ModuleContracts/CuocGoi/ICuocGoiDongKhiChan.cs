namespace GymBase.ModuleContracts.CuocGoi;

/// <summary>
/// Việc cuộc gọi phải làm khi một tài khoản chặn tài khoản khác: cuộc gọi đang đổ chuông hoặc đang nói giữa hai người bị đóng
/// và người bị chặn bị đuổi khỏi phòng; cuộc gọi nhóm thì người bị loại khỏi nhóm bị đuổi khỏi phòng. Nhóm kết nối và Nhóm chat gọi sau
/// khi việc chặn hoặc việc đổi thành viên đã COMMIT, nên không phụ thuộc vào BL cuộc gọi.
/// </summary>
public interface ICuocGoiDongKhiChan
{
    Task BLDongKhiChanAsync(Guid nguoiChanId, Guid nguoiBiChanId, CancellationToken cancellationToken);

    /// <summary>
    /// Một người không còn là thành viên Nhóm chat (bị chấm dứt khỏi lộ trình, hoặc chặn PT): nếu nhóm đang có cuộc gọi thì đuổi
    /// người đó khỏi phòng và cho rời cuộc gọi; không còn ai ở trong thì cuộc gọi kết thúc. Lỗi chỉ ghi log.
    /// </summary>
    Task BLDuoiKhiRoiNhomAsync(Guid cuocTroChuyenId, Guid taiKhoanId, CancellationToken cancellationToken);
}
