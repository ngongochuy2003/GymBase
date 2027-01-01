using GymBase.DLThongBao.Contract;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GymBase.BLThongBao.BLDayThongBao;

/// <summary>
/// Gửi lại một tin chuông cuộc gọi cho tới khi được, hết hạn, hoặc (tin đổ chuông) cuộc gọi đã tắt chuông. Mạng từ server tới
/// Google chập chờn vài giây thì người nhận vẫn thấy cuộc gọi, chỉ muộn hơn. App bỏ tin trùng theo <c>eventId</c>, nên lần trước
/// thật ra đã tới mà server không biết cũng không đổ chuông hai lần.
/// </summary>
public sealed class GuiLaiChuongService(
    IPushSender sender,
    IThietBiRepository thietBis,
    HangDoiGuiLaiChuong hangDoi,
    TimeProvider timeProvider,
    IOptions<ThongBaoOptions> options,
    ILogger<GuiLaiChuongService> logger)
{
    private DateTime UtcNow => timeProvider.GetUtcNow().UtcDateTime;

    public async Task BLGuiLaiAsync(ViecGuiLaiChuong viec, CancellationToken ct)
    {
        var tatChuong = viec.Tin.LoaiThongBao == ChuongGoiService.LoaiChuong
            ? hangDoi.TokenTatChuong(viec.CuocGoiId, viec.NguoiNhanId)
            : CancellationToken.None;
        using var dung = CancellationTokenSource.CreateLinkedTokenSource(ct, tatChuong);

        for (var lan = 1; !dung.IsCancellationRequested && UtcNow < viec.HetHan; lan++)
        {
            var ket = await GuiMotLanAsync(viec, dung.Token);
            if (ket == KetQuaDay.TokenChet)
            {
                await thietBis.DLClearPushTokenAsync(viec.ThietBiId, ct);
            }

            if (ket != KetQuaDay.LoiTam)
            {
                logger.LogInformation(
                    "Gửi lại {Loai} cuoc_goi={CuocGoiId} thiet_bi={ThietBiId} sau {Lan} lần: {Ket}.",
                    viec.Tin.LoaiThongBao, viec.CuocGoiId, viec.ThietBiId, lan, ket);
                return;
            }

            if (!await NghiAsync(dung.Token))
            {
                break;
            }
        }

        logger.LogWarning(
            "Thôi gửi lại {Loai} cuoc_goi={CuocGoiId} thiet_bi={ThietBiId}: {LyDo}.",
            viec.Tin.LoaiThongBao, viec.CuocGoiId, viec.ThietBiId, dung.IsCancellationRequested ? "cuộc gọi đã tắt chuông" : "hết hạn");
    }

    private async Task<KetQuaDay> GuiMotLanAsync(ViecGuiLaiChuong viec, CancellationToken dung)
    {
        using var heGio = CancellationTokenSource.CreateLinkedTokenSource(dung);
        heGio.CancelAfter(TimeSpan.FromSeconds(options.Value.ChoMoiLanGuiLaiChuongGiay));
        try
        {
            var kq = await sender.GuiAsync(viec.Tin with { Ttl = ChuongGoiService.TtlConLai(viec.HetHan, UtcNow) }, heGio.Token);
            return kq.Ket;
        }
        catch (OperationCanceledException)
        {
            return KetQuaDay.LoiTam;
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Gửi lại chuông cuoc_goi={CuocGoiId} thiet_bi={ThietBiId} ném lỗi.", viec.CuocGoiId, viec.ThietBiId);
            return KetQuaDay.LoiTam;
        }
    }

    private async Task<bool> NghiAsync(CancellationToken dung)
    {
        try
        {
            await Task.Delay(TimeSpan.FromMilliseconds(options.Value.NghiGiuaHaiLanGuiLaiChuongMs), dung);
            return true;
        }
        catch (OperationCanceledException)
        {
            return false;
        }
    }
}
