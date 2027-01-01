using GymBase.Base.Exceptions;
using GymBase.DLBiz.Contract.DLCuocGoi;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.CuocGoi;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GymBase.BLBiz.BLCuocGoi;

/// <summary>
/// Xử lý webhook của LiveKit. Mọi sự kiện đều xử lý theo trạng thái hiện tại của cuộc gọi trong MySQL (nguồn sự thật) nên gửi trùng
/// hay đảo thứ tự đều không sai: sự kiện của cuộc đã kết thúc bị bỏ qua, mỗi thay đổi là một câu UPDATE có điều kiện.
/// Webhook rớt thì worker đối chiếu phòng bù lại (<see cref="CuocGoiDoiChieuService"/>).
/// </summary>
public sealed class LiveKitWebhookService(
    ICuocGoiRepository cuocGoiRepository,
    CuocGoiService cuocGoiService,
    IPhongGoi phongGoi,
    IOptions<LiveKitOptions> options,
    TimeProvider timeProvider,
    ILogger<LiveKitWebhookService> logger)
{
    /// <summary>
    /// Xác thực chữ ký rồi xử lý sự kiện. Chữ ký sai hoặc chưa cấu hình LiveKit thì 401; sự kiện không liên quan hoặc thân hỏng thì
    /// bỏ qua (trả thành công để LiveKit không gửi lại).
    /// </summary>
    public async Task BLXuLyAsync(string? authorization, byte[] than, CancellationToken cancellationToken)
    {
        var cauHinh = options.Value;
        var now = timeProvider.GetUtcNow().UtcDateTime;
        if (!cauHinh.DaCauHinh || !LiveKitWebhook.XacThuc(authorization, than, cauHinh.ApiKey, cauHinh.ApiSecret, now))
        {
            throw new UnauthorizedException();
        }

        if (LiveKitWebhook.Doc(than) is not { PhongId: { } cuocGoiId } suKien)
        {
            return;
        }

        var luc = suKien.Luc is { } l && l < now ? l : now;
        switch (suKien.Loai)
        {
            case "participant_joined" when suKien.TaiKhoanId is { } vao:
                // Token vào phòng không thu hồi được và còn hạn tới HanTokenGiay, nên người vừa bị đuổi (chặn, bị loại khỏi nhóm, cuộc gọi
                // đã kết thúc) vẫn nối lại được: đuổi lại ngay nếu họ không còn là người "đã vào" của một cuộc gọi đang sống.
                if (await DuoiNeuKhongConTrongCuocAsync(cuocGoiId, vao, cancellationToken))
                {
                    break;
                }

                // Nối lại: bỏ mốc mất kết nối.
                await cuocGoiRepository.DLClearMatKetNoiAsync(cuocGoiId, vao, cancellationToken);
                break;
            case "participant_left" when suKien.TaiKhoanId is { } roi:
                // Chỉ ghi mốc; hết hạn mới kết thúc, vì SDK tự nối lại. Cuộc đã kết thúc hoặc người không còn "đã vào" thì 0 dòng.
                await cuocGoiRepository.DLSetMatKetNoiAsync(cuocGoiId, roi, luc, cancellationToken);
                break;
            case "room_finished":
                if (await cuocGoiService.BLKetThucHeThongAsync(cuocGoiId, KetQuaCuocGoi.hoan_thanh, cancellationToken))
                {
                    logger.LogInformation("Phòng {PhongId} đã đóng nên cuộc gọi kết thúc.", cuocGoiId);
                }

                break;
        }
    }

    /// <summary>
    /// True khi đã đuổi. Phòng không thuộc cuộc gọi nào (của hệ thống khác) thì không đụng tới; không đuổi được thì chỉ ghi log, vì
    /// đối chiếu phòng và mốc mất kết nối vẫn dọn ở lượt sau.
    /// </summary>
    private async Task<bool> DuoiNeuKhongConTrongCuocAsync(Guid cuocGoiId, Guid taiKhoanId, CancellationToken cancellationToken)
    {
        var cuocGoi = await cuocGoiRepository.DLGetByIdAsync(cuocGoiId, cancellationToken);
        if (cuocGoi is null)
        {
            return false;
        }

        if (cuocGoi.trang_thai != TrangThaiCuocGoi.ket_thuc
            && (await cuocGoiRepository.DLGetThanhVienAsync(cuocGoiId, cancellationToken))
                .Any(tv => tv.tai_khoan_id == taiKhoanId && tv.trang_thai == TrangThaiThanhVienCuocGoi.da_vao))
        {
            return false;
        }

        try
        {
            await phongGoi.DuoiKhoiPhongAsync(cuocGoiId, taiKhoanId, cancellationToken);
            logger.LogInformation("Tài khoản {TaiKhoanId} nối lại phòng {PhongId} khi không còn trong cuộc gọi nên bị đuổi.", taiKhoanId, cuocGoiId);
        }
        catch (Exception ex) when (ex is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning(ex, "Không đuổi được tài khoản {TaiKhoanId} nối lại phòng {PhongId}.", taiKhoanId, cuocGoiId);
        }

        return true;
    }
}
