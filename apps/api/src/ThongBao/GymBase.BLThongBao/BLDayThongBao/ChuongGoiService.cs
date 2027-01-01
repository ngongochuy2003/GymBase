using System.Text.Json;
using GymBase.DLThongBao.Contract;
using GymBase.Entities.Biz;
using GymBase.ModuleContracts.CuocGoi;
using Microsoft.Extensions.Logging;

namespace GymBase.BLThongBao.BLDayThongBao;

/// <summary>
/// Hiện thực <see cref="IChuongGoi"/>: gửi FCM data ưu tiên cao ngay trong luồng cuộc gọi (không qua <c>thong_bao</c> và worker,
/// nên chuông không chờ tới lượt quét). Gửi song song tới mọi thiết bị của người nhận; thiết bị gặp lỗi tạm hoặc hết giờ chờ thì
/// chuyển cho <see cref="GuiLaiChuongWorker"/> gửi lại ở nền, token chết thì gỡ khỏi thiết bị. Gọi nhóm gửi nhiều người một lúc (<c>...NhieuAsync</c>): một truy vấn thiết bị, gửi song song tối đa
/// <see cref="SoGuiSongSongToiDa"/> tin cùng lúc. Gộp theo <c>cuoc_goi_id</c> nên tin tắt chuông thay tin đổ chuông chưa kịp hiện.
/// </summary>
public sealed class ChuongGoiService(
    IThietBiRepository thietBis,
    IPushSender sender,
    HangDoiGuiLaiChuong hangDoi,
    TimeProvider timeProvider,
    ILogger<ChuongGoiService> logger) : IChuongGoi
{
    public const string LoaiChuong = "cuoc_goi";
    public const string LoaiTatChuong = "cuoc_goi_thay_doi";

    /// <summary>
    /// Giá trị <c>messageType</c> mà <c>expo-callkit-telecom</c> trên app đọc ngay trong service FCM native (cả khi app đã tắt) để
    /// hiện hoặc tắt màn gọi đến của hệ điều hành; khóa cùng tên chứa JSON camelCase của sự kiện. Các khóa riêng (<c>cuoc_goi_id</c>...)
    /// vẫn được gửi kèm cho app đang mở.
    /// </summary>
    public const string KieuGoiDen = "incomingCall";

    public const string KieuKetThucGoi = "callEnded";

    private static readonly TimeSpan TtlToiThieu = TimeSpan.FromSeconds(1);
    private static readonly TimeSpan TtlTatChuong = TimeSpan.FromSeconds(30);

    /// <summary>Số tin FCM gửi cùng lúc tối đa khi đổ chuông hoặc tắt chuông nhiều người.</summary>
    public const int SoGuiSongSongToiDa = 16;

    private sealed record ViecGui(Guid NguoiNhanId, string TieuDe, TimeSpan Ttl, Dictionary<string, string> DuLieu);

    public Task BLDoChuongAsync(ChuongGoiDen chuong, CancellationToken ct = default) =>
        BLDoChuongNhieuAsync([chuong], ct);

    public Task BLDoChuongNhieuAsync(IReadOnlyList<ChuongGoiDen> chuongs, CancellationToken ct = default)
    {
        if (chuongs.Count == 0)
        {
            return Task.CompletedTask;
        }

        var cuocGoiId = chuongs[0].CuocGoiId;
        var now = timeProvider.GetUtcNow().UtcDateTime;
        var viecs = chuongs.Select(chuong =>
        {
            var duLieu = new Dictionary<string, string>
            {
                ["cuoc_goi_id"] = chuong.CuocGoiId.ToString(),
                ["nguoi_goi_id"] = chuong.NguoiGoiId.ToString(),
                ["ten_nguoi_goi"] = chuong.TenNguoiGoi,
                ["loai"] = chuong.Loai,
                ["het_han"] = new DateTimeOffset(DateTime.SpecifyKind(chuong.HetHanLuc, DateTimeKind.Utc)).ToUnixTimeSeconds().ToString(),
                ["messageType"] = KieuGoiDen,
                // eventId là cuoc_goi_id: app chống trùng chuông của một cuộc gọi trên một máy (retry FCM, SignalR cùng lúc).
                [KieuGoiDen] = JsonSerializer.Serialize(new
                {
                    eventId = chuong.CuocGoiId,
                    serverCallId = chuong.CuocGoiId,
                    hasVideo = chuong.Loai == "video",
                    startedAt = now.ToString("O"),
                    caller = new { id = chuong.NguoiGoiId, displayName = chuong.TenNguoiGoi },
                }),
            };
            return new ViecGui(chuong.NguoiNhanId, chuong.TenNguoiGoi, TtlConLai(chuong.HetHanLuc, now), duLieu);
        }).ToList();
        return GuiAsync(cuocGoiId, LoaiChuong, viecs, ct);
    }

    public Task BLTatChuongAsync(Guid nguoiNhanId, Guid cuocGoiId, string trangThai, string? ketQua, CancellationToken ct = default) =>
        BLTatChuongNhieuAsync([nguoiNhanId], cuocGoiId, trangThai, ketQua, null, ct);

    public Task BLTatChuongNhieuAsync(
        IReadOnlyCollection<Guid> nguoiNhanIds,
        Guid cuocGoiId,
        string trangThai,
        string? ketQua,
        string? boQuaMaThietBi = null,
        CancellationToken ct = default)
    {
        // Đánh dấu trước khi gửi: tin đổ chuông còn đang chờ gửi lại không được tới sau tin tắt chuông.
        foreach (var nguoi in nguoiNhanIds)
        {
            hangDoi.DanhDauTatChuong(cuocGoiId, nguoi);
        }

        var viecs = nguoiNhanIds.Select(nguoi =>
        {
            var duLieu = new Dictionary<string, string>
            {
                ["cuoc_goi_id"] = cuocGoiId.ToString(),
                ["trang_thai"] = trangThai,
                ["messageType"] = KieuKetThucGoi,
                [KieuKetThucGoi] = JsonSerializer.Serialize(new
                {
                    eventId = Guid.NewGuid(),
                    serverCallId = cuocGoiId,
                    reason = LyDoKetThuc(trangThai, ketQua),
                }),
            };
            if (ketQua != null)
            {
                duLieu["ket_qua"] = ketQua;
            }

            return new ViecGui(nguoi, "Cuộc gọi", TtlTatChuong, duLieu);
        }).ToList();
        return GuiAsync(cuocGoiId, LoaiTatChuong, viecs, ct, boQuaMaThietBi);
    }

    /// <summary>Thời gian sống còn lại của tin chuông, ít nhất một giây.</summary>
    internal static TimeSpan TtlConLai(DateTime hetHan, DateTime now) => hetHan - now is var conLai && conLai > TtlToiThieu ? conLai : TtlToiThieu;

    /// <summary>Lý do kết thúc theo từ vựng của <c>expo-callkit-telecom</c> (<c>CallEndedReason</c>).</summary>
    private static string LyDoKetThuc(string trangThai, string? ketQua) => trangThai == "dang_goi"
        ? "answeredElsewhere"
        : ketQua switch
        {
            "tu_choi" => "declinedElsewhere",
            "nho" => "unanswered",
            "ban" or "loi" => "failed",
            _ => "remoteEnded",
        };

    private async Task GuiAsync(
        Guid cuocGoiId, string loai, IReadOnlyList<ViecGui> viecs, CancellationToken ct, string? boQuaMaThietBi = null)
    {
        if (viecs.Count == 0)
        {
            return;
        }

        var theoNguoi = viecs.ToDictionary(v => v.NguoiNhanId);
        var danhSach = (await thietBis.DLFindActiveWithTokenAsync([.. theoNguoi.Keys], ct))
            .Where(tb => boQuaMaThietBi is null || tb.ma_thiet_bi != boQuaMaThietBi)
            .ToList();
        if (danhSach.Count == 0)
        {
            return;
        }

        var batDau = timeProvider.GetUtcNow().UtcDateTime;
        using var gioiHan = new SemaphoreSlim(SoGuiSongSongToiDa);
        var ketQuas = await Task.WhenAll(danhSach.Select(async tb =>
        {
            var viec = theoNguoi[tb.tai_khoan_id];
            var tin = new TinPush(
                tb.push_token!,
                cuocGoiId,
                loai,
                "cuoc_goi",
                cuocGoiId,
                viec.TieuDe,
                UuTienPush.Cao,
                viec.Ttl,
                NhomGop: $"cuoc_goi:{cuocGoiId}",
                ChiDuLieu: true,
                DuLieuThem: viec.DuLieu);
            var ket = await GuiMotTinAsync(tin, tb.Id, gioiHan, ct);
            if (ket == KetQuaDay.LoiTam)
            {
                hangDoi.Them(new ViecGuiLaiChuong(cuocGoiId, viec.NguoiNhanId, tb.Id, tin, batDau + viec.Ttl));
            }

            return ket;
        }));

        // Ghi DB tuần tự sau khi gửi xong (một DbContext không dùng song song được). Hết giờ chờ FCM thì vẫn gỡ token chết.
        for (var i = 0; i < danhSach.Count; i++)
        {
            if (ketQuas[i] == KetQuaDay.TokenChet)
            {
                try
                {
                    await thietBis.DLClearPushTokenAsync(danhSach[i].Id, CancellationToken.None);
                }
                catch (Exception ex)
                {
                    logger.LogWarning(ex, "Không gỡ được token chết của thiết bị {ThietBiId}.", danhSach[i].Id);
                }
            }
        }
    }

    /// <summary>Gửi một tin tới một thiết bị. Hết giờ chờ (kể cả chưa tới lượt) hoặc sender ném lỗi thì coi là lỗi tạm.</summary>
    private async Task<KetQuaDay> GuiMotTinAsync(TinPush tin, Guid thietBiId, SemaphoreSlim gioiHan, CancellationToken ct)
    {
        try
        {
            await gioiHan.WaitAsync(ct);
        }
        catch (OperationCanceledException)
        {
            return KetQuaDay.LoiTam;
        }

        try
        {
            var kq = await sender.GuiAsync(tin, ct);
            if (kq.Ket != KetQuaDay.ThanhCong)
            {
                logger.LogWarning(
                    "Push {Loai} cuoc_goi={CuocGoiId} thiet_bi={ThietBiId} kết quả {Ket}: {Loi}",
                    tin.LoaiThongBao, tin.DoiTuongId, thietBiId, kq.Ket, kq.Loi);
            }

            return kq.Ket;
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Push {Loai} cuoc_goi={CuocGoiId} thiet_bi={ThietBiId} chưa gửi được.", tin.LoaiThongBao, tin.DoiTuongId, thietBiId);
            return KetQuaDay.LoiTam;
        }
        finally
        {
            gioiHan.Release();
        }
    }
}
