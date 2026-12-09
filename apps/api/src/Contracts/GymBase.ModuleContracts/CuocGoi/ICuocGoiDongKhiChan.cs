namespace GymBase.ModuleContracts.CuocGoi;

/// <summary>
/// Việc cuộc gọi phải làm khi một tài khoản chặn tài khoản khác: cuộc gọi đang đổ chuông hoặc đang nói giữa hai người bị đóng
/// và người bị chặn bị đuổi khỏi phòng. Nhóm kết nối gọi sau khi việc chặn đã COMMIT, nên không phụ thuộc vào BL cuộc gọi.
/// </summary>
public interface ICuocGoiDongKhiChan
{
    Task BLDongKhiChanAsync(Guid nguoiChanId, Guid nguoiBiChanId, CancellationToken cancellationToken);
}
