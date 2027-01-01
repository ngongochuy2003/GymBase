using GymBase.Base.Exceptions;
using GymBase.BLFile.BLFiles;
using GymBase.BLFile.BLProcessing;
using GymBase.BLFile.BLStorage;
using GymBase.Base.Paging;
using GymBase.Base.Validation;
using GymBase.DLFile.Contract;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.KiemDuyet;
using GymBase.ModuleContracts.QuanTri;
using GymBase.ModuleContracts.TaiKhoan;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GymBase.BLFile.BLKiemDuyet;

/// <summary>
/// Nghiệp vụ tra cứu trạng thái kiểm duyệt, gửi khiếu nại (Mobile) và hàng chờ duyệt/quyết định/thống kê (Admin Web API).
/// Không bao giờ ghi presigned URL hay nội dung ảnh vào log.
/// </summary>
public sealed class KiemDuyetService(
    ITepTinRepository tepTins,
    IKiemDuyetJobRepository jobs,
    IKetQuaKiemDuyetRepository ketQuas,
    IKhieuNaiKiemDuyetRepository khieuNais,
    IStorageResolver storageResolver,
    IImageProcessor imageProcessor,
    IEnumerable<IKiemDuyetHoanTatHandler> handlers,
    IOptions<StorageOptions> storageOptions,
    ITaiKhoanTraCuu taiKhoans,
    INhatKyQuanTri nhatKy,
    TimeProvider timeProvider,
    ILogger<KiemDuyetService> logger) : IKiemDuyetService
{
    private const string LoaiNhatKy = "tep_tin";

    private readonly StorageOptions _storageOptions = storageOptions.Value;

    public async Task<TrangThaiKiemDuyetDto> BLLayTrangThaiAsync(Guid nguoiDungId, Guid tepTinId, CancellationToken ct = default)
    {
        var tep = await tepTins.DLGetByIdAsync(tepTinId, ct);
        if (tep == null || tep.nguoi_tai_len_id != nguoiDungId)
        {
            throw new NotFoundException("Không tìm thấy tệp tin.");
        }

        var khieuNai = await khieuNais.DLFindByTepTinAndNguoiAsync(tep.Id, nguoiDungId, ct);
        return TaoTrangThaiDto(tep, khieuNai != null);
    }

    public async Task<KhieuNaiKetQuaDto> BLGuiKhieuNaiAsync(
        Guid nguoiDungId, Guid tepTinId, GuiKhieuNaiRequestDto request, CancellationToken ct = default)
    {
        var tep = await tepTins.DLGetByIdAsync(tepTinId, ct);
        if (tep == null || tep.nguoi_tai_len_id != nguoiDungId)
        {
            throw new NotFoundException("Không tìm thấy tệp tin.");
        }

        if (tep.trang_thai_kiem_duyet is not (TrangThaiKiemDuyet.tu_choi or TrangThaiKiemDuyet.bi_go))
        {
            throw new BusinessRuleException("Chỉ có thể gửi yêu cầu xem xét lại cho nội dung bị từ chối hoặc gỡ bỏ.", "MODERATION_APPEAL_NOT_ALLOWED");
        }

        var lyDo = request.LyDo?.Trim();
        if (string.IsNullOrWhiteSpace(lyDo) || lyDo.Length < 5)
        {
            throw new ValidationFailedException("ly_do", "Vui lòng nhập lý do xem xét lại (tối thiểu 5 ký tự).");
        }

        var daCo = await khieuNais.DLFindByTepTinAndNguoiAsync(tep.Id, nguoiDungId, ct);
        if (daCo != null)
        {
            throw new BusinessRuleException("Bạn đã gửi yêu cầu xem xét lại cho tệp này.", "MODERATION_APPEAL_EXISTS");
        }

        var now = timeProvider.GetUtcNow().UtcDateTime;
        var entity = new khieu_nai_kiem_duyet
        {
            Id = Guid.CreateVersion7(),
            tep_tin_id = tep.Id,
            nguoi_khieu_nai_id = nguoiDungId,
            ly_do = lyDo.Length > 1000 ? lyDo[..1000] : lyDo,
            trang_thai = TrangThaiKhieuNai.moi,
            ngay_tao = now,
        };
        await khieuNais.DLInsertAsync(entity, ct);

        // Đưa lại vào hàng chờ Admin để xem xét
        tep.trang_thai_kiem_duyet = TrangThaiKiemDuyet.can_xem_xet;
        await tepTins.DLUpdateAsync(tep, ct);

        return new KhieuNaiKetQuaDto(entity.Id, tep.Id, entity.trang_thai.ToString(), entity.ngay_tao);
    }

    public async Task<HangChoKiemDuyetResultDto> BLLayHangChoAsync(HangChoKiemDuyetQueryDto query, CancellationToken ct = default)
    {
        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, 100);

        TrangThaiKiemDuyet[] trangThais = string.IsNullOrWhiteSpace(query.TrangThai)
            ? [TrangThaiKiemDuyet.can_xem_xet]
            : EnumTheoTen.Doc<TrangThaiKiemDuyet>(query.TrangThai, ignoreCase: true, out var tt)
                ? [tt]
                : [TrangThaiKiemDuyet.can_xem_xet];

        CheDoTruyCap? cheDo = string.IsNullOrWhiteSpace(query.PhamVi)
            ? null
            : EnumTheoTen.Doc<CheDoTruyCap>(query.PhamVi, ignoreCase: true, out var cd)
                ? cd
                : null;

        var caTep = await tepTins.DLFindByModerationStatusesAsync(trangThais, query.LoaiMedia, cheDo, 500, ct);
        var ids = caTep.Select(t => t.Id).ToList();
        var ketQuaMoiNhat = await ketQuas.DLFindLatestByTepTinIdsAsync(ids, ct);
        var khieuNaiMo = (await khieuNais.DLFindOpenByTepTinIdsAsync(ids, ct))
            .Select(k => k.tep_tin_id)
            .ToHashSet();

        // Sắp xếp ưu tiên: (1) AI score >= 0.95 -> (2) Có khiếu nại mở -> (3) Điểm AI giảm dần -> (4) Cũ nhất trước
        var daSapXep = caTep
            .Select(t =>
            {
                ketQuaMoiNhat.TryGetValue(t.Id, out var kq);
                var diem = kq?.diem_toi_da;
                var coKhieuNai = khieuNaiMo.Contains(t.Id);
                var uuTienCao = (diem ?? 0) >= 0.95 || coKhieuNai;
                return new
                {
                    Tep = t,
                    KetQua = kq,
                    CoKhieuNai = coKhieuNai,
                    Rank = (diem ?? 0) >= 0.95 ? 0 : (coKhieuNai ? 1 : 2),
                    UuTien = uuTienCao ? "high" : "normal",
                };
            })
            .OrderBy(x => x.Rank)
            .ThenByDescending(x => x.KetQua?.diem_toi_da ?? -1)
            .ThenBy(x => x.Tep.ngay_tao)
            .ToList();

        var total = daSapXep.Count;
        var trangHienTai = daSapXep.Skip(PagingRequest.TinhSkip(page, pageSize)).Take(pageSize).ToList();
        var nguoiTaiLens = await taiKhoans.BLLayTomTatAsync(
            trangHienTai.Select(x => x.Tep.nguoi_tai_len_id).Distinct().ToList(), ct);
        var items = trangHienTai
            .Select(x => new MucHangChoKiemDuyetDto(
                FileId: x.Tep.Id,
                NguoiTaiLenId: x.Tep.nguoi_tai_len_id,
                MucDich: x.Tep.muc_dich,
                LoaiMime: x.Tep.loai_mime,
                CheDoTruyCap: x.Tep.che_do_truy_cap.ToString(),
                TrangThaiKiemDuyet: x.Tep.trang_thai_kiem_duyet.ToString(),
                DiemToiDa: x.KetQua?.diem_toi_da,
                MaLyDo: x.Tep.ma_ly_do_kiem_duyet ?? x.KetQua?.ma_ly_do,
                MocThoiGianGanCo: x.KetQua?.moc_thoi_gian_gan_co,
                CoKhieuNaiMo: x.CoKhieuNai,
                MucUuTien: x.UuTien,
                NgayTao: x.Tep.ngay_tao,
                NguoiTaiLenTen: nguoiTaiLens.GetValueOrDefault(x.Tep.nguoi_tai_len_id)?.HoTen))
            .ToList();

        return new HangChoKiemDuyetResultDto(items, total, page, pageSize);
    }

    public async Task<ChiTietKiemDuyetAdminDto> BLLayChiTietChoAdminAsync(Guid tepTinId, CancellationToken ct = default)
    {
        var tep = await tepTins.DLGetByIdAsync(tepTinId, ct)
            ?? throw new NotFoundException("Không tìm thấy tệp tin.");

        var lichSu = await ketQuas.DLFindByTepTinIdAsync(tep.Id, ct);
        var khieuNaiMo = (await khieuNais.DLFindOpenByTepTinIdsAsync([tep.Id], ct)).FirstOrDefault();

        // Cấp URL xem trước ngắn hạn tối đa 3 phút; không ghi URL vào log.
        string? previewUrl = null;
        DateTime? previewHetHan = null;
        var storage = storageResolver.Resolve(tep.s3_bucket);
        if (storage.SupportsPresign)
        {
            var daPhatHanh = tep.trang_thai_kiem_duyet is TrangThaiKiemDuyet.da_duyet or TrangThaiKiemDuyet.khong_can;
            var key = daPhatHanh ? tep.s3_key : FilePolicy.KeyCachLy(tep.s3_key);
            var expiry = TimeSpan.FromMinutes(3);
            previewUrl = storage.CreatePresignedGetUrl(key, expiry);
            previewHetHan = timeProvider.GetUtcNow().UtcDateTime.Add(expiry);
        }

        if (tep.che_do_truy_cap == CheDoTruyCap.rieng_tu)
        {
            // Admin mở tệp riêng tư thì để lại dấu vết (tuyệt đối không ghi URL hoặc dữ liệu ảnh).
            await nhatKy.BLGhiAsync(new MucNhatKy(LoaiNhatKy, tep.Id, "xem_tep_rieng_tu", Sau: new { tep.muc_dich }), ct);
        }

        return new ChiTietKiemDuyetAdminDto(
            FileId: tep.Id,
            NguoiTaiLenId: tep.nguoi_tai_len_id,
            LoaiDoiTuong: tep.loai_doi_tuong?.ToString(),
            DoiTuongId: tep.doi_tuong_id,
            MucDich: tep.muc_dich,
            LoaiMime: tep.loai_mime,
            KichThuocByte: tep.kich_thuoc_byte,
            CheDoTruyCap: tep.che_do_truy_cap.ToString(),
            TrangThaiKiemDuyet: tep.trang_thai_kiem_duyet.ToString(),
            MaLyDo: tep.ma_ly_do_kiem_duyet,
            ChieuRong: tep.chieu_rong,
            ChieuCao: tep.chieu_cao,
            ThoiLuongGiay: tep.thoi_luong_giay,
            PreviewUrl: previewUrl,
            PreviewHetHan: previewHetHan,
            KhieuNaiLyDo: khieuNaiMo?.ly_do,
            LichSuKetQua: lichSu.Select(k => new LichSuKetQuaKiemDuyetDto(
                k.Id, k.model_version, k.policy_version, k.diem_toi_da, k.ma_ly_do, k.moc_thoi_gian_gan_co,
                k.quyet_dinh.ToString(), k.nguoi_duyet_id, k.ghi_chu, k.ngay_duyet)).ToList(),
            NguoiTaiLenTen: (await taiKhoans.BLLayTomTatAsync([tep.nguoi_tai_len_id], ct)).GetValueOrDefault(tep.nguoi_tai_len_id)?.HoTen);
    }

    public async Task<TrangThaiKiemDuyetDto> BLQuyetDinhAdminAsync(
        Guid adminId, Guid tepTinId, QuyetDinhKiemDuyetRequestDto request, CancellationToken ct = default)
    {
        var tep = await tepTins.DLGetByIdAsync(tepTinId, ct)
            ?? throw new NotFoundException("Không tìm thấy tệp tin.");

        var hanhDong = request.HanhDong?.Trim().ToUpperInvariant();
        if (hanhDong is not ("APPROVE" or "REJECT" or "HIDE" or "RESTORE"))
        {
            throw new ValidationFailedException("hanh_dong", "Hành động phải là một trong: APPROVE, REJECT, HIDE, RESTORE.");
        }

        var now = timeProvider.GetUtcNow().UtcDateTime;
        var storage = storageResolver.Resolve(tep.s3_bucket);
        var keyCachLy = FilePolicy.KeyCachLy(tep.s3_key);
        QuyetDinhKiemDuyet quyetDinh;

        switch (hanhDong)
        {
            case "APPROVE":
                await PhatHanhTuCachLyAsync(storage, tep, keyCachLy, now, ct);
                tep.ma_ly_do_kiem_duyet = null;
                quyetDinh = QuyetDinhKiemDuyet.da_duyet;
                break;

            case "REJECT":
                await storage.DeleteAsync(tep.s3_key, ct);
                await storage.DeleteAsync(FilePolicy.KeyAnhXemTruoc(tep.s3_key), ct);
                tep.co_anh_xem_truoc = false;
                tep.trang_thai_kiem_duyet = TrangThaiKiemDuyet.tu_choi;
                tep.ma_ly_do_kiem_duyet = string.IsNullOrWhiteSpace(request.MaLyDo) ? "policy_violation" : request.MaLyDo.Trim();
                quyetDinh = QuyetDinhKiemDuyet.tu_choi;
                break;

            case "HIDE":
                // Gỡ nội dung đã phát hành: xóa ngay object khỏi vùng phát hành để thu hồi truy cập mới.
                await storage.DeleteAsync(tep.s3_key, ct);
                await storage.DeleteAsync(FilePolicy.KeyAnhXemTruoc(tep.s3_key), ct);
                tep.co_anh_xem_truoc = false;
                tep.trang_thai_kiem_duyet = TrangThaiKiemDuyet.bi_go;
                tep.trang_thai = TrangThaiTepTin.bi_go;
                tep.ma_ly_do_kiem_duyet = string.IsNullOrWhiteSpace(request.MaLyDo) ? "admin_hidden" : request.MaLyDo.Trim();
                quyetDinh = QuyetDinhKiemDuyet.bi_go;
                break;

            default: // RESTORE
                tep.trang_thai_kiem_duyet = TrangThaiKiemDuyet.can_xem_xet;
                if (tep.trang_thai == TrangThaiTepTin.bi_go)
                {
                    tep.trang_thai = tep.doi_tuong_id.HasValue ? TrangThaiTepTin.da_lien_ket : TrangThaiTepTin.da_tai_len;
                }

                quyetDinh = QuyetDinhKiemDuyet.khoi_phuc;
                break;
        }

        await tepTins.DLUpdateAsync(tep, ct);

        var ketQuaCuoi = await ketQuas.DLFindLatestByTepTinIdAsync(tep.Id, ct);
        await ketQuas.DLInsertAsync(new ket_qua_kiem_duyet
        {
            Id = Guid.CreateVersion7(),
            tep_tin_id = tep.Id,
            model_version = "admin-review",
            policy_version = _storageOptions.ModerationPolicyVersion,
            diem_toi_da = ketQuaCuoi?.diem_toi_da ?? 0.0,
            ma_ly_do = tep.ma_ly_do_kiem_duyet,
            quyet_dinh = quyetDinh,
            nguoi_duyet_id = adminId,
            ghi_chu = request.GhiChu?.Trim(),
            ngay_duyet = now,
        }, ct);

        // Đóng các khiếu nại đang mở nếu admin đã duyệt hoặc từ chối
        var coKhieuNai = false;
        if (hanhDong is "APPROVE" or "REJECT")
        {
            var dsKhieuNai = await khieuNais.DLFindOpenByTepTinIdsAsync([tep.Id], ct);
            foreach (var kn in dsKhieuNai)
            {
                kn.trang_thai = hanhDong == "APPROVE" ? TrangThaiKhieuNai.chap_nhan : TrangThaiKhieuNai.tu_choi;
                kn.nguoi_xu_ly_id = adminId;
                kn.ghi_chu_xu_ly = request.GhiChu?.Trim();
                kn.ngay_xu_ly = now;
                await khieuNais.DLUpdateAsync(kn, ct);
                coKhieuNai = true;
            }
        }

        await nhatKy.BLGhiAsync(
            new MucNhatKy(
                LoaiNhatKy, tep.Id, coKhieuNai ? "xu_ly_khieu_nai" : "kiem_duyet",
                Sau: new { quyet_dinh = quyetDinh.ToString(), ly_do = tep.ma_ly_do_kiem_duyet, ghi_chu = request.GhiChu?.Trim() }),
            ct);

        var suKien = new SuKienKiemDuyetTepTin(
            tep.Id, tep.nguoi_tai_len_id, tep.loai_doi_tuong?.ToString(), tep.doi_tuong_id, tep.muc_dich,
            tep.trang_thai_kiem_duyet.ToString(), tep.ma_ly_do_kiem_duyet);
        foreach (var handler in handlers)
        {
            try
            {
                await handler.BLXuLyKetQuaKiemDuyetAsync(suKien, ct);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Lỗi chạy IKiemDuyetHoanTatHandler sau quyết định admin trên tệp {FileId}.", tep.Id);
            }
        }

        var daKhieuNai = (await khieuNais.DLFindByTepTinAndNguoiAsync(tep.Id, tep.nguoi_tai_len_id, ct)) != null;
        return TaoTrangThaiDto(tep, daKhieuNai);
    }

    public async Task<ThongKeKiemDuyetDto> BLLayThongKeAsync(CancellationToken ct = default)
    {
        var dem = await tepTins.DLCountByModerationStatusAsync(ct);
        var soJobCho = await jobs.DLCountPendingJobsAsync(ct);

        int Lay(TrangThaiKiemDuyet tt) => dem.TryGetValue(tt, out var v) ? v : 0;

        var cho = Lay(TrangThaiKiemDuyet.cho_kiem_duyet);
        var dang = Lay(TrangThaiKiemDuyet.dang_kiem_duyet);
        var daDuyet = Lay(TrangThaiKiemDuyet.da_duyet);
        var canXem = Lay(TrangThaiKiemDuyet.can_xem_xet);
        var tuChoi = Lay(TrangThaiKiemDuyet.tu_choi);
        var biGo = Lay(TrangThaiKiemDuyet.bi_go);

        var tongDaXuLy = daDuyet + canXem + tuChoi + biGo;
        var tyLeTuDong = tongDaXuLy > 0 ? Math.Round(100.0 * (daDuyet + tuChoi) / tongDaXuLy, 2) : 0.0;

        return new ThongKeKiemDuyetDto(soJobCho, cho, dang, daDuyet, canXem, tuChoi, biGo, tyLeTuDong);
    }

    private async Task PhatHanhTuCachLyAsync(
        IFileStorage storage, tep_tin tep, string keyCachLy, DateTime now, CancellationToken ct)
    {
        var coCachLy = await storage.GetInfoAsync(keyCachLy, ct) != null;
        if (coCachLy)
        {
            if (FilePolicy.PhanLoai(tep.loai_mime) == LoaiFile.Anh && FilePolicy.CoTheXuLyNen(tep.loai_mime))
            {
                await using var goc = await storage.OpenReadAsync(keyCachLy, ct);
                using var boNho = new MemoryStream();
                await goc.CopyToAsync(boNho, ct);
                boNho.Position = 0;
                var anhSach = await imageProcessor.XuLyAsync(
                    boNho, tep.loai_mime, _storageOptions.AnhXemTruocCanhDaiPx, _storageOptions.AnhXemTruocChatLuong, ct);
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
        }

        if (tep.trang_thai == TrangThaiTepTin.bi_go)
        {
            tep.trang_thai = tep.doi_tuong_id.HasValue ? TrangThaiTepTin.da_lien_ket : TrangThaiTepTin.da_tai_len;
        }

        tep.trang_thai_kiem_duyet = TrangThaiKiemDuyet.da_duyet;
        tep.ngay_duyet = now;
    }

    private static TrangThaiKiemDuyetDto TaoTrangThaiDto(tep_tin tep, bool daKhieuNai)
    {
        var (thongDiep, coTheKhieuNai) = tep.trang_thai_kiem_duyet switch
        {
            TrangThaiKiemDuyet.cho_kiem_duyet or TrangThaiKiemDuyet.dang_kiem_duyet => ("Đang kiểm duyệt", false),
            TrangThaiKiemDuyet.can_xem_xet => ("Đang được xem xét thêm", false),
            TrangThaiKiemDuyet.da_duyet or TrangThaiKiemDuyet.khong_can => ("Đã duyệt", false),
            TrangThaiKiemDuyet.tu_choi => ("Nội dung không đáp ứng tiêu chuẩn cộng đồng.", !daKhieuNai),
            TrangThaiKiemDuyet.bi_go => ("Nội dung đã bị gỡ theo tiêu chuẩn cộng đồng.", !daKhieuNai),
            _ => ("Đang xử lý", false),
        };

        return new TrangThaiKiemDuyetDto(
            tep.Id,
            tep.trang_thai_kiem_duyet.ToString(),
            tep.ma_ly_do_kiem_duyet,
            thongDiep,
            coTheKhieuNai,
            daKhieuNai,
            tep.ngay_duyet);
    }
}
