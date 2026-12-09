using GymBase.DLThongBao.Contract;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GymBase.BLThongBao.BLDayThongBao;

/// <summary>
/// Phía gửi của outbox (ADR-2, quyết định 3 đến 6): quét dòng <c>thong_bao</c> kênh push đã tới hạn, giành dòng bằng cập nhật có
/// điều kiện, gửi tới mọi thiết bị đang hoạt động của tài khoản, rồi ghi kết quả. Giao ít nhất một lần: lỗi tạm thì thử lại với
/// backoff, token chết thì gỡ token, lỗi cấu hình thì dừng và ghi log mức lỗi.
/// </summary>
public sealed class ThongBaoDayService(
    IThongBaoRepository thongBaos,
    IThietBiRepository thietBis,
    IPushSender sender,
    IOptions<ThongBaoOptions> options,
    TimeProvider timeProvider,
    ILogger<ThongBaoDayService> logger)
{
    private readonly ThongBaoOptions _options = options.Value;

    /// <summary>Xử lý một lượt cả hai luồng (chat rồi nhắc lịch); trả tổng số dòng đã giành và xử lý.</summary>
    public async Task<int> BLDayThongBaoChoGuiAsync(CancellationToken ct = default) =>
        await BLDayThongBaoChoGuiAsync(LuongThongBao.Chat, ct) + await BLDayThongBaoChoGuiAsync(LuongThongBao.Khac, ct);

    /// <summary>
    /// Xử lý một lượt các dòng đến hạn của một luồng: <paramref name="luong"/> là chat hoặc các loại còn lại
    /// (nhắc lịch...). Hai luồng chạy bằng hai worker riêng nên chat dồn không làm trễ nhắc. Trả số dòng đã giành và xử lý
    /// (kể cả khi kết quả là lỗi hoặc thử lại).
    /// Lỗi giữa chừng (DB, hủy) không để dòng kẹt <c>dang_gui</c>: dòng chưa ghi kết quả được trả về <c>cho_gui</c>.
    /// </summary>
    public async Task<int> BLDayThongBaoChoGuiAsync(LuongThongBao luong, CancellationToken ct = default)
    {
        var now = timeProvider.GetUtcNow().UtcDateTime;
        var cacDong = await thongBaos.DLFindDueAsync(now, now.AddMinutes(-_options.ReclaimMinutes), luong, _options.BatchSize, ct);

        // Đọc và ghi DB tuần tự (một DbContext không dùng song song được); chỉ các lần gọi FCM chạy song song.
        var thongKe = new ThongKe();
        var viecs = new List<ViecDay>();
        // Dòng đã giành mà chưa ghi kết quả: lỗi giữa chừng thì trả về cho_gui, không để kẹt tới hết ReclaimMinutes.
        var chuaGhi = new List<thong_bao>();
        try
        {
            foreach (var dong in cacDong)
            {
                if (!await thongBaos.DLTryClaimAsync(dong, now, ct))
                {
                    continue;
                }

                chuaGhi.Add(dong);
                thongKe.Dong++;
                // Đọc lại sau khi giành dòng để lấy đúng trạng thái mới nhất.
                var moi = await thongBaos.DLGetByIdAsync(dong.Id, ct);
                if (moi == null)
                {
                    chuaGhi.Remove(dong);
                    continue;
                }

                chuaGhi[^1] = moi;
                var thietBiList = await thietBis.DLFindActiveWithTokenAsync(moi.tai_khoan_id, ct);
                // Mặc định LoiTam (không phải ThanhCong) để ô chưa có kết quả không bị tính là gửi thành công.
                viecs.Add(new ViecDay(moi, thietBiList, Enumerable.Repeat(KetQuaDay.LoiTam, thietBiList.Count).ToArray()));
            }

            var luot = viecs.SelectMany(v => v.ThietBis.Select((tb, i) => (Viec: v, ThietBi: tb, Chi: i))).ToList();
            await Parallel.ForEachAsync(
                luot,
                new ParallelOptions { MaxDegreeOfParallelism = Math.Max(1, _options.MaxParallelSends), CancellationToken = ct },
                async (l, token) => l.Viec.KetQuas[l.Chi] = await GuiMotThietBiAsync(l.Viec.Dong, l.ThietBi, token));

            foreach (var viec in viecs)
            {
                try
                {
                    await GhiKetQuaAsync(viec, timeProvider.GetUtcNow().UtcDateTime, thongKe, ct);
                    chuaGhi.Remove(viec.Dong);
                }
                catch (Exception ex) when (ex is not OperationCanceledException)
                {
                    // Dòng này ở lại chuaGhi để được trả về cho_gui; các dòng khác vẫn được ghi.
                    logger.LogError(ex, "Ghi kết quả push lỗi, thong_bao={ThongBaoId}; trả dòng về cho_gui.", viec.Dong.Id);
                }
            }
        }
        finally
        {
            await TraVeChoGuiAsync(chuaGhi);
        }

        if (thongKe.Dong > 0)
        {
            logger.LogInformation(
                "Đẩy thông báo ({Luong}): dong={Dong} da_gui={DaGui} thu_lai={ThuLai} loi={Loi} huy={Huy} tin_thanh_cong={TinOk} token_chet={TokenChet}",
                luong, thongKe.Dong, thongKe.DaGui, thongKe.ThuLai, thongKe.Loi, thongKe.Huy, thongKe.TinThanhCong,
                thongKe.TokenChet);
        }

        return thongKe.Dong;
    }

    /// <summary>
    /// Trả dòng chưa ghi kết quả về <c>cho_gui</c> (không tính một lần thử). Cố gắng hết sức: dùng token riêng để vẫn chạy khi đang
    /// tắt app, lỗi từng dòng chỉ ghi log (dòng đó sẽ được giành lại sau ReclaimMinutes).
    /// </summary>
    private async Task TraVeChoGuiAsync(List<thong_bao> dongs)
    {
        foreach (var dong in dongs)
        {
            try
            {
                dong.trang_thai_gui = TrangThaiGui.cho_gui;
                dong.thoi_diem_nhan = null;
                await thongBaos.DLUpdateAsync(dong, CancellationToken.None);
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Không trả được dòng về cho_gui, thong_bao={ThongBaoId}; chờ giành lại sau hạn.", dong.Id);
            }
        }
    }

    private async Task GhiKetQuaAsync(ViecDay viec, DateTime now, ThongKe thongKe, CancellationToken ct)
    {
        var dong = viec.Dong;
        for (var i = 0; i < viec.ThietBis.Count; i++)
        {
            switch (viec.KetQuas[i])
            {
                case KetQuaDay.ThanhCong:
                    thongKe.TinThanhCong++;
                    break;
                case KetQuaDay.TokenChet:
                    thongKe.TokenChet++;
                    await thietBis.DLClearPushTokenAsync(viec.ThietBis[i].Id, ct);
                    break;
                case KetQuaDay.LoiCauHinh:
                    // Thường là cấu hình Firebase sai, ảnh hưởng mọi thiết bị: ghi mức lỗi để cảnh báo.
                    logger.LogError("Push lỗi cấu hình, thong_bao={ThongBaoId}: kiểm tra Firebase và service account.", dong.Id);
                    break;
            }
        }

        KetThuc(dong, [.. viec.KetQuas], now, thongKe);
        await thongBaos.DLUpdateAsync(dong, ct);
    }

    /// <summary>Lỗi bất ngờ của sender (mạng đứt, timeout) được coi là lỗi tạm để dòng không mất.</summary>
    private async Task<KetQuaDay> GuiMotThietBiAsync(thong_bao dong, thiet_bi thietBi, CancellationToken ct)
    {
        var laTinNhan = dong.loai_thong_bao == LoaiThongBao.tin_nhan;
        var tin = new TinPush(
            thietBi.push_token!,
            dong.Id,
            dong.loai_thong_bao.ToString(),
            dong.loai_doi_tuong,
            dong.doi_tuong_id,
            dong.tieu_de,
            ThongBaoPolicy.UuTien(dong.loai_thong_bao),
            ThongBaoPolicy.Ttl(dong.loai_thong_bao),
            laTinNhan ? dong.noi_dung : null,
            laTinNhan ? $"tin_nhan:{dong.doi_tuong_id}" : null);

        try
        {
            var ketQua = await sender.GuiAsync(tin, ct);
            if (ketQua.Ket != KetQuaDay.ThanhCong)
            {
                logger.LogWarning(
                    "Push thong_bao={ThongBaoId} thiet_bi={ThietBiId} kết quả {Ket}: {Loi}", dong.Id, thietBi.Id, ketQua.Ket, ketQua.Loi);
            }

            return ketQua.Ket;
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "Push thong_bao={ThongBaoId} thiet_bi={ThietBiId} ném lỗi, coi là lỗi tạm.", dong.Id, thietBi.Id);
            return KetQuaDay.LoiTam;
        }
    }

    /// <summary>
    /// Có ít nhất một thiết bị nhận thì <c>da_gui</c>. Không thì: lỗi cấu hình là <c>loi</c> ngay; lỗi tạm thì thử lại tới hết số
    /// lần rồi <c>loi</c>; còn lại (không có thiết bị, hoặc mọi token đều chết) là <c>huy</c> vì không còn nơi để push, dòng vẫn
    /// nằm trong hộp thư.
    /// </summary>
    private void KetThuc(thong_bao dong, List<KetQuaDay> ketQuas, DateTime now, ThongKe thongKe)
    {
        dong.thoi_diem_nhan = null;

        if (ketQuas.Contains(KetQuaDay.ThanhCong))
        {
            dong.trang_thai_gui = TrangThaiGui.da_gui;
            dong.thoi_diem_da_gui = now;
            thongKe.DaGui++;
        }
        else if (ketQuas.Contains(KetQuaDay.LoiCauHinh))
        {
            dong.trang_thai_gui = TrangThaiGui.loi;
            thongKe.Loi++;
        }
        else if (ketQuas.Contains(KetQuaDay.LoiTam))
        {
            dong.so_lan_thu++;
            if (dong.so_lan_thu >= _options.MaxAttempts)
            {
                dong.trang_thai_gui = TrangThaiGui.loi;
                thongKe.Loi++;
            }
            else
            {
                dong.trang_thai_gui = TrangThaiGui.cho_gui;
                dong.thoi_diem_thu_lai = now + Backoff(dong.so_lan_thu);
                thongKe.ThuLai++;
            }
        }
        else
        {
            dong.trang_thai_gui = TrangThaiGui.huy;
            thongKe.Huy++;
        }
    }

    /// <summary>Lần lỗi thứ n chờ <c>BackoffSeconds * 2^(n-1)</c>, không quá <c>MaxBackoffSeconds</c>.</summary>
    private TimeSpan Backoff(int soLanDaThu)
    {
        var giay = _options.BackoffSeconds * Math.Pow(2, Math.Min(soLanDaThu - 1, 20));
        return TimeSpan.FromSeconds(Math.Min(giay, _options.MaxBackoffSeconds));
    }

    private sealed record ViecDay(thong_bao Dong, IReadOnlyList<thiet_bi> ThietBis, KetQuaDay[] KetQuas);

    private sealed class ThongKe
    {
        public int Dong, DaGui, ThuLai, Loi, Huy, TinThanhCong, TokenChet;
    }
}
