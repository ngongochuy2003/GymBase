using GymBase.BLFile.BLFiles;
using GymBase.BLFile.BLProcessing;
using GymBase.BLFile.BLStorage;
using GymBase.DLFile.Contract;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.KiemDuyet;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GymBase.BLFile.BLKiemDuyet;

/// <summary>
/// Xử lý từng lô job trong <c>kiem_duyet_job</c>: nhận việc có lease + lock_token, quét AI ảnh/video trên bản cố định ở vùng cách ly,
/// ghi <c>ket_qua_kiem_duyet</c>, phát hành bản sạch sang vùng đã duyệt nếu <c>APPROVED</c>, và gọi <see cref="IKiemDuyetHoanTatHandler"/>.
/// Khi AI lỗi: retry backoff tối đa 3 lần rồi chuyển <c>can_xem_xet</c>, tuyệt đối không tự duyệt.
/// </summary>
public sealed class KiemDuyetXuLyService(
    IKiemDuyetJobRepository jobs,
    IKetQuaKiemDuyetRepository ketQuas,
    ITepTinRepository tepTins,
    IStorageResolver storageResolver,
    IImageProcessor imageProcessor,
    IContentModerator contentModerator,
    IEnumerable<IKiemDuyetHoanTatHandler> handlers,
    IOptions<ModerationOptions> options,
    IOptions<StorageOptions> storageOptions,
    TimeProvider timeProvider,
    ILogger<KiemDuyetXuLyService> logger)
{
    private static readonly int[] BackoffSeconds = [30, 120, 600];
    private readonly ModerationOptions _options = options.Value;

    public async Task<int> BLXuLyJobChoKiemDuyetAsync(CancellationToken ct = default)
    {
        var now = timeProvider.GetUtcNow().UtcDateTime;
        var danhSach = await jobs.DLFindReadyJobsAsync(now, Math.Max(1, _options.WorkerBatchSize), ct);

        var daXuLy = 0;
        foreach (var job in danhSach)
        {
            var lockToken = Guid.NewGuid().ToString("N");
            var leaseUntil = now.AddMinutes(Math.Max(1, _options.LeaseMinutes));
            if (!await jobs.DLTryClaimJobAsync(job, leaseUntil, lockToken, now, ct))
            {
                continue;
            }

            await XuLyMotJobAsync(job, lockToken, ct);
            daXuLy++;
        }

        return daXuLy;
    }

    private async Task XuLyMotJobAsync(kiem_duyet_job job, string lockToken, CancellationToken ct)
    {
        var now = timeProvider.GetUtcNow().UtcDateTime;
        var tep = await tepTins.DLGetByIdAsync(job.tep_tin_id, ct);

        // Tệp đã bị xóa hoặc đã đổi phiên bản object_version_hash: đóng job cũ để tránh ghi đè bản mới.
        if (tep == null || !string.Equals(tep.object_version_hash, job.object_version_hash, StringComparison.Ordinal))
        {
            await jobs.DLCompleteJobAsync(
                job.Id, lockToken, TrangThaiJobKiemDuyet.xong, job.so_lan_thu, now, "Tệp không còn tồn tại hoặc đã đổi phiên bản.", now, ct);
            return;
        }

        // Nếu admin đã quyết định trước khi worker chạy xong, giữ nguyên quyết định của admin.
        if (tep.trang_thai_kiem_duyet is TrangThaiKiemDuyet.da_duyet or TrangThaiKiemDuyet.tu_choi or TrangThaiKiemDuyet.bi_go)
        {
            await jobs.DLCompleteJobAsync(job.Id, lockToken, TrangThaiJobKiemDuyet.xong, job.so_lan_thu, now, null, now, ct);
            return;
        }

        tep.trang_thai_kiem_duyet = TrangThaiKiemDuyet.dang_kiem_duyet;
        await tepTins.DLUpdateAsync(tep, ct);

        var storage = storageResolver.Resolve(tep.s3_bucket);
        var keyCachLy = FilePolicy.KeyCachLy(tep.s3_key);
        var loai = FilePolicy.PhanLoai(tep.loai_mime);

        try
        {
            KetQuaQuetAiDto kqAi;
            await using (var stream = await storage.OpenReadAsync(keyCachLy, ct))
            {
                var tenTep = tep.ten_tep_goc ?? $"{tep.Id}{FilePolicy.DuoiTep(tep.loai_mime)}";
                kqAi = loai == LoaiFile.Video
                    ? await contentModerator.BLQuetVideoAsync(stream, tenTep, tep.loai_mime, ct)
                    : await contentModerator.BLQuetAnhAsync(stream, tenTep, tep.loai_mime, ct);
            }

            var quyetDinh = kqAi.QuyetDinh.ToUpperInvariant() switch
            {
                "APPROVED" => QuyetDinhKiemDuyet.da_duyet,
                "REJECTED" => QuyetDinhKiemDuyet.tu_choi,
                _ => QuyetDinhKiemDuyet.can_xem_xet,
            };

            var ketThuc = timeProvider.GetUtcNow().UtcDateTime;
            await ketQuas.DLInsertAsync(new ket_qua_kiem_duyet
            {
                Id = Guid.CreateVersion7(),
                tep_tin_id = tep.Id,
                model_version = kqAi.ModelVersion,
                policy_version = kqAi.PolicyVersion,
                diem_toi_da = Math.Clamp(kqAi.DiemToiDa, 0.0, 1.0),
                ma_ly_do = kqAi.MaLyDo,
                moc_thoi_gian_gan_co = kqAi.MocThoiGianGanCoJson,
                quyet_dinh = quyetDinh,
                nguoi_duyet_id = null,
                ngay_duyet = ketThuc,
            }, ct);

            tep.chieu_rong = kqAi.ChieuRong ?? tep.chieu_rong;
            tep.chieu_cao = kqAi.ChieuCao ?? tep.chieu_cao;
            tep.thoi_luong_giay = kqAi.ThoiLuongGiay ?? tep.thoi_luong_giay;
            tep.ma_ly_do_kiem_duyet = kqAi.MaLyDo;

            if (quyetDinh == QuyetDinhKiemDuyet.da_duyet)
            {
                await PhatHanhBanSachAsync(storage, tep, keyCachLy, ketThuc, ct);
            }
            else if (quyetDinh == QuyetDinhKiemDuyet.tu_choi)
            {
                tep.trang_thai_kiem_duyet = TrangThaiKiemDuyet.tu_choi;
            }
            else
            {
                tep.trang_thai_kiem_duyet = TrangThaiKiemDuyet.can_xem_xet;
            }

            // Chỉ ghi kết quả và phát sự kiện khi lock_token vẫn hợp lệ (chống race condition khi lease hết hạn).
            var dongThanhCong = await jobs.DLCompleteJobAsync(
                job.Id, lockToken, TrangThaiJobKiemDuyet.xong, job.so_lan_thu + 1, ketThuc, null, ketThuc, ct);
            if (!dongThanhCong)
            {
                logger.LogWarning("Bỏ qua cập nhật tệp {FileId} vì lock_token của job {JobId} đã hết hiệu lực.", tep.Id, job.Id);
                return;
            }

            await tepTins.DLUpdateAsync(tep, ct);
            await PhatSuKienAsync(tep, ct);
        }
        catch (MediaKhongHopLeException ex)
        {
            // Lỗi kỹ thuật tệp (file hỏng, video quá 30s / vượt 720p): từ chối kỹ thuật, không retry vô ích.
            var ketThuc = timeProvider.GetUtcNow().UtcDateTime;
            logger.LogWarning("Từ chối kỹ thuật tệp {FileId}: [{Code}] {Message}", tep.Id, ex.Code, ex.Message);

            await ketQuas.DLInsertAsync(new ket_qua_kiem_duyet
            {
                Id = Guid.CreateVersion7(),
                tep_tin_id = tep.Id,
                model_version = "technical-validator",
                policy_version = job.policy_version,
                diem_toi_da = 0.0,
                ma_ly_do = ex.Code,
                quyet_dinh = QuyetDinhKiemDuyet.tu_choi,
                ghi_chu = ex.Message,
                ngay_duyet = ketThuc,
            }, ct);

            tep.trang_thai_kiem_duyet = TrangThaiKiemDuyet.tu_choi;
            tep.ma_ly_do_kiem_duyet = ex.Code;
            if (await jobs.DLCompleteJobAsync(job.Id, lockToken, TrangThaiJobKiemDuyet.xong, job.so_lan_thu + 1, ketThuc, ex.Message, ketThuc, ct))
            {
                await tepTins.DLUpdateAsync(tep, ct);
                await PhatSuKienAsync(tep, ct);
            }
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            var lanThuMoi = job.so_lan_thu + 1;
            var ketThuc = timeProvider.GetUtcNow().UtcDateTime;
            var hetLuot = lanThuMoi >= Math.Max(1, _options.MaxAttempts);

            logger.LogError(ex, "Job kiểm duyệt {JobId} cho tệp {FileId} gặp lỗi (lần {Attempt}/{Max}).", job.Id, tep.Id, lanThuMoi, _options.MaxAttempts);

            var delaySec = BackoffSeconds[Math.Min(lanThuMoi - 1, BackoffSeconds.Length - 1)];
            var trangThaiJobMoi = hetLuot ? TrangThaiJobKiemDuyet.loi : TrangThaiJobKiemDuyet.cho;
            var chayTiep = hetLuot ? ketThuc : ketThuc.AddSeconds(delaySec);

            if (await jobs.DLCompleteJobAsync(job.Id, lockToken, trangThaiJobMoi, lanThuMoi, chayTiep, ex.Message, ketThuc, ct))
            {
                // Hết lượt retry: chuyển sang hàng chờ admin (can_xem_xet), tuyệt đối không tự duyệt.
                tep.trang_thai_kiem_duyet = hetLuot ? TrangThaiKiemDuyet.can_xem_xet : TrangThaiKiemDuyet.cho_kiem_duyet;
                if (hetLuot)
                {
                    tep.ma_ly_do_kiem_duyet = "ai_worker_error";
                }

                await tepTins.DLUpdateAsync(tep, ct);
            }
        }
    }

    private async Task PhatHanhBanSachAsync(
        IFileStorage storage, tep_tin tep, string keyCachLy, DateTime now, CancellationToken ct)
    {
        // Với ảnh JPEG/PNG/WebP: re-encode bỏ toàn bộ EXIF/GPS, tính blurhash và tạo ảnh xem trước khi ghi sang vùng phát hành.
        // Video chỉ chép sang; worker xử lý tệp sẽ lấy khung hình đầu làm ảnh xem trước.
        if (FilePolicy.PhanLoai(tep.loai_mime) == LoaiFile.Anh && FilePolicy.CoTheXuLyNen(tep.loai_mime))
        {
            await using var goc = await storage.OpenReadAsync(keyCachLy, ct);
            using var boNho = new MemoryStream();
            await goc.CopyToAsync(boNho, ct);
            boNho.Position = 0;

            var anhSach = await imageProcessor.XuLyAsync(
                boNho, tep.loai_mime, storageOptions.Value.AnhXemTruocCanhDaiPx, storageOptions.Value.AnhXemTruocChatLuong, ct);
            await using var moi = new MemoryStream(anhSach.Data);
            await storage.SaveAsync(tep.s3_key, moi, tep.loai_mime, ct);
            await using var nho = new MemoryStream(anhSach.AnhXemTruoc);
            await storage.SaveAsync(FilePolicy.KeyAnhXemTruoc(tep.s3_key), nho, "image/jpeg", ct);
            tep.co_anh_xem_truoc = true;

            tep.kich_thuoc_byte = anhSach.Data.Length;
            tep.blurhash = anhSach.Blurhash;
            tep.trang_thai_xu_ly = TrangThaiXuLyTepTin.xong;
        }
        else
        {
            await storage.CopyAsync(keyCachLy, tep.s3_key, ct);
            tep.trang_thai_xu_ly = FilePolicy.TrangThaiXuLyBanDau(tep.loai_mime);
        }

        tep.trang_thai_kiem_duyet = TrangThaiKiemDuyet.da_duyet;
        tep.ngay_duyet = now;
    }

    private async Task PhatSuKienAsync(tep_tin tep, CancellationToken ct)
    {
        var suKien = new SuKienKiemDuyetTepTin(
            TepTinId: tep.Id,
            NguoiTaiLenId: tep.nguoi_tai_len_id,
            LoaiDoiTuong: tep.loai_doi_tuong?.ToString(),
            DoiTuongId: tep.doi_tuong_id,
            MucDich: tep.muc_dich,
            TrangThaiKiemDuyetMoi: tep.trang_thai_kiem_duyet.ToString(),
            MaLyDo: tep.ma_ly_do_kiem_duyet);

        foreach (var handler in handlers)
        {
            try
            {
                await handler.BLXuLyKetQuaKiemDuyetAsync(suKien, ct);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Lỗi khi chạy IKiemDuyetHoanTatHandler cho tệp {FileId}.", tep.Id);
            }
        }
    }
}
