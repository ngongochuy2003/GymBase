using GymBase.Base.Exceptions;
using GymBase.DLBiz.Contract.DLCuocGoi;
using GymBase.Entities.Biz.Enums;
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
}
