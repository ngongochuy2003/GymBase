using GymBase.Base.Exceptions;
using GymBase.BLFile.BLStorage;
using GymBase.DLFile.Contract;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.TepTin;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GymBase.BLFile.BLFiles;

public sealed class TepTinService(
    IStorageResolver storageResolver,
    ITepTinRepository tepTins,
    IEnumerable<IFileTruyCapPolicy> policies,
    IOptions<StorageOptions> options,
    TimeProvider timeProvider,
    ILogger<TepTinService> logger,
    IKiemDuyetJobRepository? kiemDuyetJobs = null) : ITepTinService
{
    private static readonly TimeSpan GioVietNam = TimeSpan.FromHours(7);
    private readonly StorageOptions _options = options.Value;

    public async Task<XinUploadResultDto> BLXinUploadAsync(
        Guid nguoiDungId, XinUploadRequestDto request, CancellationToken ct = default)
    {
        if (!FilePolicy.TryGetRule(request.MucDich, out var rule))
        {
            throw new ValidationFailedException(
                "muc_dich",
                $"Mục đích upload '{request.MucDich}' không hợp lệ. Cho phép: {string.Join(", ", FilePolicy.CacMucDich)}.",
                FileErrorCodes.PurposeInvalid);
        }

        var mime = FilePolicy.ChuanHoaMime(request.LoaiMime);
        var loai = FilePolicy.PhanLoai(mime);
        if (mime == null || loai is not { } loaiFile || !rule.Loai.Contains(loaiFile))
        {
            throw new ValidationFailedException(
                "loai_mime", $"Loại tệp '{request.LoaiMime}' không được phép cho mục đích '{rule.MucDich}'.", FileErrorCodes.TypeNotAllowed);
        }

        var toiDa = _options.RequireModerationBeforePublish && loaiFile == LoaiFile.Video
            ? Math.Min(FilePolicy.DungLuongToiDa(loaiFile, _options), _options.MaxVideoModerationBytes)
            : FilePolicy.DungLuongToiDa(loaiFile, _options);
        if (request.KichThuocByte <= 0 || request.KichThuocByte > toiDa)
        {
            throw new ValidationFailedException(
                "kich_thuoc_byte",
                request.KichThuocByte <= 0
                    ? "Tệp tải lên rỗng."
                    : $"Dung lượng tệp ({request.KichThuocByte} byte) vượt quá giới hạn ({toiDa} byte).",
                FileErrorCodes.TooLarge);
        }

        if (_options.RequireModerationBeforePublish && loaiFile == LoaiFile.Video && kiemDuyetJobs != null)
        {
            var soJobCho = await kiemDuyetJobs.DLCountPendingJobsAsync(ct);
            if (soJobCho >= _options.MaxPendingModerationJobsForVideo)
            {
                throw new BusinessRuleException(
                    "Hệ thống kiểm duyệt video đang quá tải. Vui lòng thử tải video lên lại sau ít phút.",
                    FileErrorCodes.ModerationQueueOverloaded);
            }
        }

        var now = timeProvider.GetUtcNow().UtcDateTime;
        await KiemHanMucAsync(nguoiDungId, loaiFile, request.KichThuocByte, now, ct);

        var provider = storageResolver.GetDefault();
        if (!provider.SupportsPresign)
        {
            throw new InvalidOperationException(
                $"Storage '{provider.ProviderName}' không ký được presigned URL. Đặt Storage:DefaultProvider là MINIO hoặc S3.");
        }

        var id = Guid.CreateVersion7();
        var entity = new tep_tin
        {
            Id = id,
            nguoi_tai_len_id = nguoiDungId,
            ten_tep_goc = TenTep(request.TenTep),
            muc_dich = rule.MucDich,
            s3_bucket = TenBucket(provider),
            s3_key = $"{rule.MucDich}/{now:yyyy}/{now:MM}/{id}{FilePolicy.DuoiTep(mime)}",
            loai_mime = mime,
            kich_thuoc_byte = request.KichThuocByte,
            che_do_truy_cap = rule.CheDoMacDinh,
            trang_thai = TrangThaiTepTin.cho_tai_len,
            ngay_tao = now,
        };
        await tepTins.DLInsertAsync(entity, ct);

        var expiry = TimeSpan.FromMinutes(_options.PutExpiryMinutes);
        var form = provider.CreatePresignedUpload(FilePolicy.KeyTam(id), mime, toiDa, expiry);
        return new XinUploadResultDto(id, new UploadTargetDto(form.Url, "POST", form.Fields, "file", now.Add(expiry)));
    }

    public async Task<XacNhanUploadResultDto> BLXacNhanUploadAsync(Guid nguoiDungId, Guid fileId, CancellationToken ct = default)
    {
        var entity = await tepTins.DLGetByIdAsync(fileId, ct);
        if (entity == null || entity.nguoi_tai_len_id != nguoiDungId)
        {
            throw new NotFoundException("Không tìm thấy tệp tin.");
        }

        if (entity.trang_thai is TrangThaiTepTin.da_tai_len or TrangThaiTepTin.da_lien_ket)
        {
            return ToResult(entity);
        }

        if (entity.trang_thai != TrangThaiTepTin.cho_tai_len)
        {
            throw new BusinessRuleException("Tệp tin không còn ở trạng thái chờ tải lên.", FileErrorCodes.InvalidState);
        }

        var storage = storageResolver.Resolve(entity.s3_bucket);
        var keyTam = FilePolicy.KeyTam(entity.Id);
        var info = await storage.GetInfoAsync(keyTam, ct);
        if (info == null)
        {
            throw new ValidationFailedException(
                "file_id", "Tệp chưa được tải lên kho lưu trữ.", FileErrorCodes.NotUploaded);
        }

        // Kích thước thật lấy từ storage; policy lúc ký đã giới hạn, đây là lớp kiểm thứ hai và ghi lại số liệu đúng cho hạn mức.
        var toiDa = FilePolicy.DungLuongToiDa(FilePolicy.PhanLoai(entity.loai_mime) ?? LoaiFile.TaiLieu, _options);
        var khop = info.Length > 0 && info.Length <= toiDa
                   && string.Equals(FilePolicy.ChuanHoaMime(info.ContentType), entity.loai_mime, StringComparison.Ordinal);
        if (khop)
        {
            var head = await storage.ReadHeadAsync(keyTam, FilePolicy.SoByteKiemMagic, ct);
            khop = FilePolicy.KhopMagicBytes(entity.loai_mime, head);
        }

        if (!khop)
        {
            logger.LogWarning(
                "Tệp {FileId} không khớp khai báo: khai {Mime}, thực tế {ActualMime} {ActualSize} byte (tối đa {Max}).",
                entity.Id, entity.loai_mime, info.ContentType, info.Length, toiDa);
            entity.trang_thai = TrangThaiTepTin.loi;
            await tepTins.DLUpdateAsync(entity, ct);
            await storage.DeleteAsync(keyTam, ct);
            throw new ValidationFailedException(
                "file_id", "Nội dung tệp không khớp với khai báo khi xin tải lên.", FileErrorCodes.ContentMismatch);
        }

        var now = timeProvider.GetUtcNow().UtcDateTime;
        var canKiemDuyet = _options.RequireModerationBeforePublish && FilePolicy.CanKiemDuyetAi(entity.loai_mime);
        var keyDich = canKiemDuyet ? FilePolicy.KeyCachLy(entity.s3_key) : entity.s3_key;

        // Copy trước, ghi DB sau, xóa key tạm cuối: lỗi giữa chừng thì gọi lại confirm được; key tạm sót lại để job dọn / lifecycle xóa.
        await storage.CopyAsync(keyTam, keyDich, ct);
        entity.kich_thuoc_byte = info.Length;
        entity.trang_thai_xu_ly = canKiemDuyet ? TrangThaiXuLyTepTin.khong_can : FilePolicy.TrangThaiXuLyBanDau(entity.loai_mime);
        entity.trang_thai = TrangThaiTepTin.da_tai_len;
        entity.ngay_xac_nhan = now;
        entity.object_version_hash = !string.IsNullOrWhiteSpace(info.ETag) ? info.ETag : $"{info.Length}-{now.Ticks}";
        entity.trang_thai_kiem_duyet = canKiemDuyet ? TrangThaiKiemDuyet.cho_kiem_duyet : TrangThaiKiemDuyet.khong_can;
        await tepTins.DLUpdateAsync(entity, ct);

        if (canKiemDuyet && kiemDuyetJobs != null)
        {
            var daCoJob = await kiemDuyetJobs.DLFindByTepTinAndVersionAsync(
                entity.Id, entity.object_version_hash, _options.ModerationPolicyVersion, ct);
            if (daCoJob == null)
            {
                await kiemDuyetJobs.DLInsertAsync(new kiem_duyet_job
                {
                    Id = Guid.CreateVersion7(),
                    tep_tin_id = entity.Id,
                    object_version_hash = entity.object_version_hash,
                    policy_version = _options.ModerationPolicyVersion,
                    trang_thai = TrangThaiJobKiemDuyet.cho,
                    so_lan_thu = 0,
                    thoi_diem_chay_tiep = now,
                    ngay_tao = now,
                }, ct);
            }
        }

        try
        {
            await storage.DeleteAsync(keyTam, ct);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Không xóa được key tạm {Key} của tệp {FileId}; để job dọn xử lý.", keyTam, entity.Id);
        }

        // TODO(FILE): ảnh xem trước cho video (cần ffmpeg trong image Docker của API); ảnh HEIC chưa giải mã được nên chưa bỏ EXIF.
        return ToResult(entity);
    }

    public async Task<FileUrlDto> BLLayUrlAsync(Guid nguoiXemId, Guid fileId, CancellationToken ct = default)
    {
        var urls = await BLLayUrlsAsync(nguoiXemId, [fileId], ct);
        return urls.TryGetValue(fileId, out var url) ? url : throw new NotFoundException("Không tìm thấy tệp tin.");
    }

    public async Task<IReadOnlyDictionary<Guid, FileUrlDto>> BLLayUrlsAsync(
        Guid nguoiXemId, IReadOnlyCollection<Guid> fileIds, CancellationToken ct = default)
    {
        var ketQua = new Dictionary<Guid, FileUrlDto>();
        if (fileIds.Count == 0)
        {
            return ketQua;
        }

        var caTep = (await tepTins.DLFindByIdsAsync(fileIds.Distinct().ToList(), ct))
            .Where(t => t.trang_thai is TrangThaiTepTin.da_tai_len or TrangThaiTepTin.da_lien_ket)
            .ToList();
        var duocXem = await XacDinhDuocXemAsync(nguoiXemId, caTep, ct);

        var now = timeProvider.GetUtcNow().UtcDateTime;
        foreach (var tep in caTep.Where(t => duocXem.Contains(t.Id)))
        {
            var daPhatHanh = tep.trang_thai_kiem_duyet is TrangThaiKiemDuyet.da_duyet or TrangThaiKiemDuyet.khong_can;
            var keyDoc = daPhatHanh ? tep.s3_key : FilePolicy.KeyCachLy(tep.s3_key);
            var congKhai = daPhatHanh && tep.che_do_truy_cap == CheDoTruyCap.cong_khai;
            var expiry = TimeSpan.FromMinutes(congKhai ? _options.GetPublicExpiryMinutes : _options.GetPrivateExpiryMinutes);
            var storage = storageResolver.Resolve(tep.s3_bucket);
            var url = storage.CreatePresignedGetUrl(keyDoc, expiry);
            // Ảnh xem trước chỉ trả cho tệp đã phát hành, để nội dung chờ duyệt hoặc bị từ chối không lộ qua bản thu nhỏ.
            var anhXemTruoc = daPhatHanh && tep.co_anh_xem_truoc
                ? storage.CreatePresignedGetUrl(FilePolicy.KeyAnhXemTruoc(tep.s3_key), expiry)
                : null;
            ketQua[tep.Id] = new FileUrlDto(tep.Id, url, now.Add(expiry), tep.loai_mime, tep.blurhash, anhXemTruoc);
        }

        return ketQua;
    }

    /// <summary>
    /// Chủ file luôn xem được. Người khác chỉ xem được khi tệp đã phát hành (<c>da_duyet</c> hoặc <c>khong_can</c>) và thỏa policy của đối tượng đích.
    /// File chưa gắn chỉ chủ xem được.
    /// </summary>
    private async Task<HashSet<Guid>> XacDinhDuocXemAsync(Guid nguoiXemId, List<tep_tin> caTep, CancellationToken ct)
    {
        var duocXem = caTep.Where(t => t.nguoi_tai_len_id == nguoiXemId).Select(t => t.Id).ToHashSet();
        var nguoiKhac = caTep
            .Where(t => !duocXem.Contains(t.Id)
                        && t.trang_thai == TrangThaiTepTin.da_lien_ket
                        && t.trang_thai_kiem_duyet is TrangThaiKiemDuyet.da_duyet or TrangThaiKiemDuyet.khong_can)
            .ToList();

        foreach (var nhom in nguoiKhac.GroupBy(t => t.loai_doi_tuong?.ToString()))
        {
            var policy = nhom.Key is { } loai ? policies.FirstOrDefault(p => p.LoaiDoiTuong == loai) : null;
            if (policy != null)
            {
                var cacTep = nhom.Select(t => new TepTinTruyCap(t.Id, t.nguoi_tai_len_id, t.doi_tuong_id, t.muc_dich)).ToList();
                duocXem.UnionWith(await policy.BLKiemTruyCapAsync(nguoiXemId, cacTep, ct));
            }
            else
            {
                duocXem.UnionWith(nhom.Where(t => t.che_do_truy_cap == CheDoTruyCap.cong_khai).Select(t => t.Id));
            }
        }

        return duocXem;
    }

    public Task BLGanAsync(
        Guid nguoiDungId,
        IReadOnlyCollection<Guid> fileIds,
        string loaiDoiTuong,
        Guid doiTuongId,
        IReadOnlyCollection<string> mucDichChoPhep,
        CancellationToken ct = default) =>
        GanAsync(nguoiDungId, fileIds, loaiDoiTuong, doiTuongId, mucDichChoPhep, null, ct);

    public Task BLGanLaiAsync(
        Guid nguoiDungId,
        IReadOnlyCollection<Guid> fileIds,
        string loaiDoiTuong,
        Guid doiTuongId,
        IReadOnlyCollection<string> mucDichChoPhep,
        DoiTuongTep nguon,
        CancellationToken ct = default) =>
        GanAsync(nguoiDungId, fileIds, loaiDoiTuong, doiTuongId, mucDichChoPhep, nguon, ct);

    public async Task BLGoAsync(
        DoiTuongTep doiTuong, string mucDich, IReadOnlyCollection<Guid> giuLaiIds, CancellationToken ct = default)
    {
        var daGan = await tepTins.DLFindLinkedAsync(DocLoai(doiTuong.Loai), doiTuong.Id, mucDich, ct);
        foreach (var tep in daGan.Where(t => !giuLaiIds.Contains(t.Id)))
        {
            await GoTepAsync(tep, ct);
        }
    }

    public async Task BLGoTepAsync(DoiTuongTep doiTuong, IReadOnlyCollection<Guid> fileIds, CancellationToken ct = default)
    {
        if (fileIds.Count == 0)
        {
            return;
        }

        var loai = DocLoai(doiTuong.Loai);
        var caTep = await tepTins.DLFindByIdsAsync(fileIds, ct);
        foreach (var tep in caTep.Where(t => t.trang_thai == TrangThaiTepTin.da_lien_ket
            && t.loai_doi_tuong == loai && t.doi_tuong_id == doiTuong.Id))
        {
            await GoTepAsync(tep, ct);
        }
    }

    private async Task GoTepAsync(tep_tin tep, CancellationToken ct)
    {
        tep.loai_doi_tuong = null;
        tep.doi_tuong_id = null;
        tep.thu_tu_hien_thi = 0;
        tep.trang_thai = TrangThaiTepTin.da_tai_len;
        // Job dọn tính tuổi file chưa gắn từ mốc này: tính lại để file vừa gỡ không bị xóa ngay.
        tep.ngay_xac_nhan = timeProvider.GetUtcNow().UtcDateTime;
        await tepTins.DLUpdateAsync(tep, ct);
    }

    public async Task<IReadOnlyList<Guid>> BLLayTepAsync(
        DoiTuongTep doiTuong, string mucDich, CancellationToken ct = default) =>
        (await tepTins.DLFindLinkedAsync(DocLoai(doiTuong.Loai), doiTuong.Id, mucDich, ct)).Select(t => t.Id).ToList();

    public async Task<IReadOnlyDictionary<Guid, Guid>> BLSaoChepAsync(
        Guid nguoiDungId, DoiTuongTep nguon, IReadOnlyCollection<Guid> fileIds, CancellationToken ct = default)
    {
        var ketQua = new Dictionary<Guid, Guid>();
        if (fileIds.Count == 0)
        {
            return ketQua;
        }

        var loaiNguon = DocLoai(nguon.Loai);
        var caTep = (await tepTins.DLFindByIdsAsync(fileIds.Distinct().ToList(), ct))
            .Where(t => t.trang_thai == TrangThaiTepTin.da_lien_ket
                && t.loai_doi_tuong == loaiNguon && t.doi_tuong_id == nguon.Id)
            .ToList();
        var now = timeProvider.GetUtcNow().UtcDateTime;
        // Kiểm hạn mức cho cả lô trước khi chép, để không chép dở.
        var homNay = await LayTaiLenHomNayAsync(nguoiDungId, now, ct);
        foreach (var nhom in caTep.GroupBy(t => FilePolicy.PhanLoai(t.loai_mime) ?? LoaiFile.TaiLieu))
        {
            KiemSoLuong(homNay, nhom.Key, nhom.Count());
        }

        KiemDungLuong(homNay, caTep.Sum(t => t.kich_thuoc_byte));

        foreach (var goc in caTep)
        {
            var id = Guid.CreateVersion7();
            var banChep = new tep_tin
            {
                Id = id,
                nguoi_tai_len_id = nguoiDungId,
                ten_tep_goc = goc.ten_tep_goc,
                muc_dich = goc.muc_dich,
                s3_bucket = goc.s3_bucket,
                s3_key = $"{goc.muc_dich}/{now:yyyy}/{now:MM}/{id}{FilePolicy.DuoiTep(goc.loai_mime)}",
                loai_mime = goc.loai_mime,
                kich_thuoc_byte = goc.kich_thuoc_byte,
                che_do_truy_cap = goc.che_do_truy_cap,
                trang_thai = TrangThaiTepTin.da_tai_len,
                ngay_tao = now,
                ngay_xac_nhan = now,
                // Gốc chưa xử lý xong (còn EXIF) thì bản chép cũng phải qua xử lý.
                trang_thai_xu_ly = goc.trang_thai_xu_ly == TrangThaiXuLyTepTin.xong
                    ? TrangThaiXuLyTepTin.xong
                    : FilePolicy.TrangThaiXuLyBanDau(goc.loai_mime),
                blurhash = goc.blurhash,
            };
            await storageResolver.Resolve(goc.s3_bucket).CopyAsync(goc.s3_key, banChep.s3_key, ct);
            await tepTins.DLInsertAsync(banChep, ct);
            ketQua[goc.Id] = id;
        }

        return ketQua;
    }

    private static LoaiDoiTuongTepTin DocLoai(string loaiDoiTuong) =>
        Enum.TryParse<LoaiDoiTuongTepTin>(loaiDoiTuong, ignoreCase: false, out var loai)
            ? loai
            : throw new ArgumentException($"Loại đối tượng '{loaiDoiTuong}' không hợp lệ.", nameof(loaiDoiTuong));

    private async Task GanAsync(
        Guid nguoiDungId,
        IReadOnlyCollection<Guid> fileIds,
        string loaiDoiTuong,
        Guid doiTuongId,
        IReadOnlyCollection<string> mucDichChoPhep,
        DoiTuongTep? nguon,
        CancellationToken ct)
    {
        if (fileIds.Count == 0)
        {
            return;
        }

        var loai = DocLoai(loaiDoiTuong);
        var loaiNguon = nguon is null ? (LoaiDoiTuongTepTin?)null : DocLoai(nguon.Loai);

        var thuTu = fileIds.ToList();
        if (thuTu.Distinct().Count() != thuTu.Count)
        {
            throw new ValidationFailedException("file_ids", "Danh sách tệp đính kèm bị trùng.");
        }

        var caTep = (await tepTins.DLFindByIdsAsync(thuTu, ct)).ToDictionary(t => t.Id);
        if (caTep.Count != thuTu.Count || caTep.Values.Any(t => t.nguoi_tai_len_id != nguoiDungId))
        {
            throw new ValidationFailedException("file_ids", "Tệp đính kèm không tồn tại hoặc không phải của bạn.");
        }

        foreach (var tep in caTep.Values)
        {
            if (tep.trang_thai == TrangThaiTepTin.da_lien_ket
                && tep.loai_doi_tuong == loai
                && tep.doi_tuong_id == doiTuongId)
            {
                continue;
            }

            var cuaNguon = tep.trang_thai == TrangThaiTepTin.da_lien_ket && nguon is not null
                && tep.loai_doi_tuong == loaiNguon && tep.doi_tuong_id == nguon.Id;
            if (tep.trang_thai != TrangThaiTepTin.da_tai_len && !cuaNguon)
            {
                throw new ValidationFailedException(
                    "file_ids", "Tệp đính kèm chưa tải lên xong hoặc đã được dùng ở nơi khác.", FileErrorCodes.InvalidState);
            }

            if (!mucDichChoPhep.Contains(tep.muc_dich ?? string.Empty, StringComparer.OrdinalIgnoreCase))
            {
                throw new ValidationFailedException(
                    "file_ids", "Tệp đính kèm không dùng được cho mục này.", FileErrorCodes.PurposeInvalid);
            }
        }

        for (var i = 0; i < thuTu.Count; i++)
        {
            var tep = caTep[thuTu[i]];
            tep.loai_doi_tuong = loai;
            tep.doi_tuong_id = doiTuongId;
            tep.thu_tu_hien_thi = i + 1;
            tep.trang_thai = TrangThaiTepTin.da_lien_ket;
            await tepTins.DLUpdateAsync(tep, ct);
        }
    }

    public async Task BLXoaAsync(Guid nguoiDungId, Guid fileId, CancellationToken ct = default)
    {
        var entity = await tepTins.DLGetByIdAsync(fileId, ct);
        if (entity == null || entity.nguoi_tai_len_id != nguoiDungId)
        {
            throw new NotFoundException("Không tìm thấy tệp tin.");
        }

        if (entity.trang_thai == TrangThaiTepTin.da_lien_ket)
        {
            throw new BusinessRuleException("Tệp tin đang được sử dụng nên không xóa được.", FileErrorCodes.InvalidState);
        }

        var storage = storageResolver.Resolve(entity.s3_bucket);
        await storage.DeleteAsync(FilePolicy.KeyTam(entity.Id), ct);
        await storage.DeleteAsync(FilePolicy.KeyCachLy(entity.s3_key), ct);
        await storage.DeleteAsync(entity.s3_key, ct);
        await storage.DeleteAsync(FilePolicy.KeyAnhXemTruoc(entity.s3_key), ct);
        await tepTins.DLDeleteAsync(entity.Id, ct);
    }

    private async Task KiemHanMucAsync(Guid nguoiDungId, LoaiFile loai, long kichThuoc, DateTime now, CancellationToken ct)
    {
        var homNay = await LayTaiLenHomNayAsync(nguoiDungId, now, ct);

        if (homNay.Count(t => t.trang_thai == TrangThaiTepTin.cho_tai_len) >= _options.MaxPendingUploads)
        {
            throw VuotHanMuc("Bạn đang có quá nhiều tệp chờ tải lên. Hãy thử lại sau ít phút.");
        }

        KiemSoLuong(homNay, loai, 1);
        KiemDungLuong(homNay, kichThuoc);
    }

    private Task<IReadOnlyList<tep_tin>> LayTaiLenHomNayAsync(Guid nguoiDungId, DateTime now, CancellationToken ct) =>
        tepTins.DLFindByUploaderSinceAsync(nguoiDungId, (now + GioVietNam).Date - GioVietNam, ct);

    private void KiemSoLuong(IReadOnlyList<tep_tin> homNay, LoaiFile loai, int them)
    {
        var toiDa = loai switch
        {
            LoaiFile.Anh => _options.MaxImagesPerDay,
            LoaiFile.Video => _options.MaxVideosPerDay,
            LoaiFile.AmThanh => _options.MaxAudiosPerDay,
            _ => _options.MaxDocumentsPerDay,
        };
        if (homNay.Count(t => FilePolicy.PhanLoai(t.loai_mime) == loai) + them > toiDa)
        {
            throw VuotHanMuc("Bạn đã đạt số lượng tệp tối đa được tải lên trong ngày.");
        }
    }

    private void KiemDungLuong(IReadOnlyList<tep_tin> homNay, long them)
    {
        if (homNay.Sum(t => t.kich_thuoc_byte) + them > _options.MaxBytesPerDay)
        {
            throw VuotHanMuc("Bạn đã đạt dung lượng tối đa được tải lên trong ngày.");
        }
    }

    private static BusinessRuleException VuotHanMuc(string detail) => new(detail, FileErrorCodes.QuotaExceeded);

    private string TenBucket(IFileStorage provider) =>
        string.Equals(provider.ProviderName, "LOCAL", StringComparison.OrdinalIgnoreCase)
            ? "LOCAL"
            : string.IsNullOrWhiteSpace(_options.BucketName) ? provider.ProviderName : _options.BucketName;

    private static string? TenTep(string? tenTep)
    {
        var ten = string.IsNullOrWhiteSpace(tenTep) ? null : Path.GetFileName(tenTep.Trim());
        return ten is { Length: > 200 } ? ten[..200] : ten;
    }

    private static XacNhanUploadResultDto ToResult(tep_tin tep) =>
        new(tep.Id, tep.loai_mime, tep.kich_thuoc_byte, tep.muc_dich ?? string.Empty, tep.trang_thai.ToString());
}
