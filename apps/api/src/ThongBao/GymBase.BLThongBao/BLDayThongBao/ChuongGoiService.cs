using GymBase.DLThongBao.Contract;
using GymBase.Entities.Biz;
using GymBase.ModuleContracts.CuocGoi;
using Microsoft.Extensions.Logging;

namespace GymBase.BLThongBao.BLDayThongBao;

/// <summary>
/// Hiện thực <see cref="IChuongGoi"/>: gửi FCM data ưu tiên cao ngay trong luồng cuộc gọi (không qua <c>thong_bao</c> và worker,
/// nên chuông không chờ tới lượt quét). Gửi song song tới mọi thiết bị của người nhận; lỗi từng thiết bị chỉ ghi log, token chết
/// thì gỡ khỏi thiết bị. Gộp theo <c>cuoc_goi_id</c> nên tin tắt chuông thay tin đổ chuông chưa kịp hiện.
/// </summary>
public sealed class ChuongGoiService(
    IThietBiRepository thietBis,
    IPushSender sender,
    TimeProvider timeProvider,
    ILogger<ChuongGoiService> logger) : IChuongGoi
{
    public const string LoaiChuong = "cuoc_goi";
    public const string LoaiTatChuong = "cuoc_goi_thay_doi";

    private static readonly TimeSpan TtlToiThieu = TimeSpan.FromSeconds(1);
    private static readonly TimeSpan TtlTatChuong = TimeSpan.FromSeconds(30);

    public Task BLDoChuongAsync(ChuongGoiDen chuong, CancellationToken ct = default)
    {
        var ttl = chuong.HetHanLuc - timeProvider.GetUtcNow().UtcDateTime;
        if (ttl < TtlToiThieu)
        {
            ttl = TtlToiThieu;
        }

        var duLieu = new Dictionary<string, string>
        {
            ["cuoc_goi_id"] = chuong.CuocGoiId.ToString(),
            ["nguoi_goi_id"] = chuong.NguoiGoiId.ToString(),
            ["ten_nguoi_goi"] = chuong.TenNguoiGoi,
            ["loai"] = chuong.Loai,
            ["het_han"] = new DateTimeOffset(DateTime.SpecifyKind(chuong.HetHanLuc, DateTimeKind.Utc)).ToUnixTimeSeconds().ToString(),
        };
        return GuiMoiThietBiAsync(chuong.NguoiNhanId, chuong.CuocGoiId, LoaiChuong, chuong.TenNguoiGoi, ttl, duLieu, ct);
    }

    public Task BLTatChuongAsync(Guid nguoiNhanId, Guid cuocGoiId, string trangThai, string? ketQua, CancellationToken ct = default)
    {
        var duLieu = new Dictionary<string, string>
        {
            ["cuoc_goi_id"] = cuocGoiId.ToString(),
            ["trang_thai"] = trangThai,
        };
        if (ketQua != null)
        {
            duLieu["ket_qua"] = ketQua;
        }

        return GuiMoiThietBiAsync(nguoiNhanId, cuocGoiId, LoaiTatChuong, "Cuộc gọi", TtlTatChuong, duLieu, ct);
    }

    private async Task GuiMoiThietBiAsync(
        Guid taiKhoanId,
        Guid cuocGoiId,
        string loai,
        string tieuDe,
        TimeSpan ttl,
        Dictionary<string, string> duLieu,
        CancellationToken ct)
    {
        var danhSach = await thietBis.DLFindActiveWithTokenAsync(taiKhoanId, ct);
        if (danhSach.Count == 0)
        {
            return;
        }

        var ketQuas = await Task.WhenAll(danhSach.Select(async tb =>
        {
            var tin = new TinPush(
                tb.push_token!,
                cuocGoiId,
                loai,
                "cuoc_goi",
                cuocGoiId,
                tieuDe,
                UuTienPush.Cao,
                ttl,
                NhomGop: $"cuoc_goi:{cuocGoiId}",
                ChiDuLieu: true,
                DuLieuThem: duLieu);
            try
            {
                var kq = await sender.GuiAsync(tin, ct);
                if (kq.Ket != KetQuaDay.ThanhCong)
                {
                    logger.LogWarning(
                        "Push {Loai} cuoc_goi={CuocGoiId} thiet_bi={ThietBiId} kết quả {Ket}: {Loi}", loai, cuocGoiId, tb.Id, kq.Ket, kq.Loi);
                }

                return kq.Ket;
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogWarning(ex, "Push {Loai} cuoc_goi={CuocGoiId} thiet_bi={ThietBiId} ném lỗi.", loai, cuocGoiId, tb.Id);
                return KetQuaDay.LoiTam;
            }
        }));

        // Ghi DB tuần tự sau khi gửi xong (một DbContext không dùng song song được).
        for (var i = 0; i < danhSach.Count; i++)
        {
            if (ketQuas[i] == KetQuaDay.TokenChet)
            {
                try
                {
                    await thietBis.DLClearPushTokenAsync(danhSach[i].Id, ct);
                }
                catch (Exception ex) when (ex is not OperationCanceledException)
                {
                    logger.LogWarning(ex, "Không gỡ được token chết của thiết bị {ThietBiId}.", danhSach[i].Id);
                }
            }
        }
    }
}
