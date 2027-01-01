using FluentValidation;
using GymBase.Base.Auth;
using GymBase.Base.Crud;
using GymBase.Base.Entities;
using GymBase.Base.Exceptions;
using GymBase.Base.Paging;
using GymBase.Base.Validation;
using GymBase.DLBiz.Contract;
using GymBase.DLBiz.Contract.DLBaoCao;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.TaiKhoan;
using GymBase.ModuleContracts.TepTin;

namespace GymBase.BLBiz.BaiViet;

/// <summary>
/// Nghiệp vụ bài viết và tương tác mạng xã hội (bảng tin, đăng bài, thích, bình luận),
/// dùng chung cho controller web (<c>Controllers/</c>) và mobile (<c>Mob/Controllers/</c>).
/// </summary>
public sealed class BaiVietService
    : BaseService<bai_viet, BaiVietDto, BaiVietCreateDto, BaiVietUpdateDto>
{
    private readonly IBaiVietRepository _baiVietRepository;
    private readonly ITuongTacBaiVietRepository _tuongTacRepository;
    private readonly IValidator<BaiVietCreateDto> _createValidator;
    private readonly IValidator<BinhLuanCreateDto> _commentValidator;
    private readonly IFileLienKet _fileLienKet;
    private readonly IFileUrlProvider _fileUrls;
    private readonly IBaoCaoViPhamRepository _baoCaoRepository;
    private readonly ITaiKhoanTraCuu _taiKhoans;
    private readonly IGiaoDich _giaoDich;

    public BaiVietService(
        IBaiVietRepository baiVietRepository,
        ITuongTacBaiVietRepository tuongTacRepository,
        TimeProvider timeProvider,
        ICurrentUser currentUser,
        IValidator<BaiVietCreateDto> createValidator,
        IValidator<BaiVietUpdateDto> updateValidator,
        IValidator<BinhLuanCreateDto> commentValidator,
        IFileLienKet fileLienKet,
        IFileUrlProvider fileUrls,
        IBaoCaoViPhamRepository baoCaoRepository,
        ITaiKhoanTraCuu taiKhoans,
        IGiaoDich giaoDich)
        : base(baiVietRepository, timeProvider, currentUser, createValidator, updateValidator)
    {
        _baiVietRepository = baiVietRepository;
        _tuongTacRepository = tuongTacRepository;
        _createValidator = createValidator;
        _commentValidator = commentValidator;
        _fileLienKet = fileLienKet;
        _fileUrls = fileUrls;
        _baoCaoRepository = baoCaoRepository;
        _taiKhoans = taiKhoans;
        _giaoDich = giaoDich;
    }

    private static readonly HashSet<string> SystemSeedUserNames = new(StringComparer.OrdinalIgnoreCase)
    {
        "seed",
        "admin",
        "pt.minh",
        "pt.lan",
        "hv.huy",
        "hv.phuong",
    };

    private const int PageSizeToiDa = 50;

    /// <summary><c>tep_tin.muc_dich</c> của ảnh/video đính kèm bài viết.</summary>
    private const string PostFilePurpose = "post";

    protected override string EntityDisplayName => "bài viết";

    /// <summary>Lấy danh sách bài viết cho bảng tin (hỗ trợ lọc theo tab và làm giàu thông tin tác giả, ảnh, lượt thích/bình luận).</summary>
    public async Task<PagingResult<BaiVietDto>> BLGetFeedAsync(
        string? tab,
        PagingRequest request,
        CancellationToken cancellationToken)
    {
        var page = await _baiVietRepository.DLGetFeedPagingAsync(
            tab,
            CurrentUser.UserId,
            request.Normalize(),
            cancellationToken);

        var dtos = await EnrichPostsAsync(page.data, cancellationToken);
        return new PagingResult<BaiVietDto>(dtos, page.meta.page, page.meta.page_size, page.meta.total);
    }

    /// <summary>
    /// Bảng tin tải theo con trỏ cho app: không đếm tổng nên nhanh, và bài mới đăng không làm lặp bài giữa hai lần tải.
    /// </summary>
    /// <exception cref="ValidationFailedException">Con trỏ không đọc được.</exception>
    public async Task<CursorResult<BaiVietDto>> BLGetFeedCursorAsync(
        string? tab,
        string? cursor,
        int pageSize,
        CancellationToken cancellationToken)
    {
        pageSize = Math.Clamp(pageSize, 1, PageSizeToiDa);
        var xepTheoTuongTac = tab?.Trim().ToLowerInvariant() == "trending";
        var sau = xepTheoTuongTac ? null : MaConTro.Giai<ConTroBaiViet>(cursor);
        var boQua = xepTheoTuongTac ? Math.Max(0, MaConTro.Giai<ViTri>(cursor)?.bo_qua ?? 0) : 0;

        // Lấy dư một bài để biết còn đoạn sau hay không.
        var rows = await _baiVietRepository.DLGetFeedAsync(tab, CurrentUser.UserId, sau, boQua, pageSize + 1, cancellationToken);
        var trang = rows.Take(pageSize).ToList();

        string? tiep = null;
        if (rows.Count > pageSize)
        {
            var cuoi = trang[^1];
            tiep = xepTheoTuongTac ? MaConTro.Ma(new ViTri(boQua + pageSize))
                : cuoi.ngay_dang is { } ngayDang ? MaConTro.Ma(new ConTroBaiViet(ngayDang, cuoi.Id))
                : null;
        }

        return new CursorResult<BaiVietDto>(await EnrichPostsAsync(trang, cancellationToken), pageSize, tiep);
    }

    /// <summary>Lưu hoặc bỏ lưu một bài. Lưu thì phải còn được xem bài; bỏ lưu thì luôn được.</summary>
    /// <exception cref="NotFoundException">Lưu một bài không được xem.</exception>
    public async Task<KetQuaLuuBaiVietDto> BLSetSavedAsync(Guid baiVietId, bool luu, CancellationToken cancellationToken)
    {
        var actorId = ResolveActorId();
        if (luu)
        {
            _ = await LayBaiXemDuocAsync(baiVietId, cancellationToken);
            await _baiVietRepository.DLSavePostAsync(
                actorId, baiVietId, TimeProvider.GetUtcNow().UtcDateTime, cancellationToken);
        }
        else
        {
            await _baiVietRepository.DLUnsavePostAsync(actorId, baiVietId, cancellationToken);
        }

        return new KetQuaLuuBaiVietDto(baiVietId, luu);
    }

    /// <summary>Bài đã lưu của người gọi, mới lưu trước; bài không còn được xem thì không trả.</summary>
    /// <exception cref="ValidationFailedException">Con trỏ không đọc được.</exception>
    public async Task<CursorResult<BaiVietDto>> BLGetSavedAsync(string? cursor, int pageSize, CancellationToken cancellationToken)
    {
        pageSize = Math.Clamp(pageSize, 1, PageSizeToiDa);
        var rows = await _baiVietRepository.DLGetSavedAsync(
            ResolveActorId(), MaConTro.Giai<ConTroDaLuu>(cursor), pageSize + 1, cancellationToken);
        var trang = rows.Take(pageSize).ToList();
        var tiep = rows.Count > pageSize ? MaConTro.Ma(new ConTroDaLuu(trang[^1].ngay_luu, trang[^1].bai.Id)) : null;

        return new CursorResult<BaiVietDto>(
            await EnrichPostsAsync(trang.Select(x => x.bai).ToList(), cancellationToken), pageSize, tiep);
    }

    /// <summary>Con trỏ của tab xếp theo tương tác: thứ tự đổi liên tục nên chỉ nhớ số bài đã tải.</summary>
    private sealed record ViTri(int bo_qua);

    /// <summary>Lấy danh sách bài viết đã đăng của một tài khoản (hiển thị trên hồ sơ cá nhân).</summary>
    public async Task<IReadOnlyList<BaiVietDto>> BLGetByTacGiaAsync(
        Guid tacGiaId,
        int limit,
        CancellationToken cancellationToken)
    {
        var rows = await _baiVietRepository.DLGetByTacGiaAsync(tacGiaId, CurrentUser.UserId, limit, cancellationToken);
        return await EnrichPostsAsync(rows, cancellationToken);
    }

    /// <summary>Danh sách chung chỉ gồm bài người gọi được xem, như bảng tin. Admin xem bài đã ẩn qua <see cref="BaiVietQuanTriService"/>.</summary>
    public override Task<PagingResult<BaiVietDto>> BLGetPagingAsync(PagingRequest request, CancellationToken cancellationToken) =>
        BLGetFeedAsync(null, request, cancellationToken);

    public override async Task<BaiVietDto> BLGetByIdAsync(Guid id, CancellationToken cancellationToken)
    {
        var entity = await LayBaiXemDuocAsync(id, cancellationToken);
        var dtos = await EnrichPostsAsync([entity], cancellationToken);
        return dtos[0];
    }

    /// <summary>
    /// Chỉ tác giả được xóa bài của mình; Admin muốn gỡ thì ẩn bài. Lượt lưu, thích, bình luận mất theo bài; tệp đính kèm được gỡ
    /// để job dọn tệp xóa.
    /// </summary>
    public override async Task BLDeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        await KiemTacGiaAsync(id, cancellationToken);
        await _giaoDich.ExecuteAsync(ct => XoaBaiAsync(id, ct), cancellationToken);
    }

    private async Task XoaBaiAsync(Guid id, CancellationToken cancellationToken)
    {
        await _baiVietRepository.DLDeleteSavesByPostIdAsync(id, cancellationToken);
        await _tuongTacRepository.DLDeleteByPostIdAsync(id, cancellationToken);
        await _fileLienKet.BLGoAsync(
            new DoiTuongTep(nameof(LoaiDoiTuongTepTin.bai_viet), id), PostFilePurpose, [], cancellationToken);
        await base.BLDeleteAsync(id, cancellationToken);
    }

    /// <summary>Tác giả sửa bài của mình; trả bài như lúc xem (tác giả, ảnh, số đếm).</summary>
    public override async Task<BaiVietDto> BLUpdateAsync(Guid id, BaiVietUpdateDto dto, CancellationToken cancellationToken)
    {
        await base.BLUpdateAsync(id, dto, cancellationToken);
        return await BLGetByIdAsync(id, cancellationToken);
    }

    protected override async Task BLBeforeUpdateAsync(Guid id, BaiVietUpdateDto dto, CancellationToken cancellationToken)
    {
        var baiViet = await KiemTacGiaAsync(id, cancellationToken);
        if (EnumTheoTen.Doc<TrangThaiBaiViet>(dto.trang_thai, ignoreCase: true, out var trangThai)
            && !TacGiaDoiDuoc(trangThai)
            && trangThai != baiViet.trang_thai)
        {
            throw new ValidationFailedException(
                nameof(BaiVietUpdateDto.trang_thai), "Bạn chỉ chuyển được bài giữa bản nháp và đã đăng.");
        }

        if (!ChuNhap.CoChu(dto.noi_dung)
            && !(await _baiVietRepository.DLGetMediaByPostIdsAsync([id], cancellationToken)).ContainsKey(id))
        {
            throw new ValidationFailedException(nameof(BaiVietUpdateDto.noi_dung), BaiVietCreateValidator.ThieuNoiDung);
        }
    }

    public override async Task<BaiVietDto> BLCreateAsync(BaiVietCreateDto dto, CancellationToken cancellationToken)
    {
        await _createValidator.ValidateOrThrowAsync(dto, cancellationToken);
        await BLBeforeCreateAsync(dto, cancellationToken);

        var utcNow = TimeProvider.GetUtcNow().UtcDateTime;
        var entity = BLCreateEntity(dto);
        var creatorName = CurrentUser.UserName;
        entity.MarkCreated(creatorName, utcNow);

        // Bấm Đăng nhiều lần với cùng tệp: lần sau thấy tệp đã có bài nên không tạo thêm bài. Cùng mã thì trả bài đã tạo.
        entity = await _giaoDich.ExecuteKhoaTaiKhoanAsync(
            [entity.tac_gia_id],
            async ct =>
            {
                if (dto.ma_bai_client is { } ma
                    && await _baiVietRepository.DLGetByIdAsync(ma, ct) is { } daCo
                    && daCo.tac_gia_id == entity.tac_gia_id)
                {
                    return daCo;
                }

                await LuuBaiMoiAsync(entity, dto, utcNow, ct);
                return entity;
            },
            cancellationToken);

        var enriched = await EnrichPostsAsync([entity], cancellationToken, dto.chu_de);
        return enriched[0];
    }

    private async Task LuuBaiMoiAsync(bai_viet entity, BaiVietCreateDto dto, DateTime utcNow, CancellationToken cancellationToken)
    {
        // Gắn tệp trước khi lưu bài: tệp sai (của người khác, chưa upload xong...) thì không tạo bài viết dở.
        if (dto.file_ids is { Count: > 0 } fileIds)
        {
            await _fileLienKet.BLGanAsync(
                entity.tac_gia_id, fileIds, nameof(LoaiDoiTuongTepTin.bai_viet), entity.Id, [PostFilePurpose], cancellationToken);
        }

        await _baiVietRepository.DLInsertAsync(entity, cancellationToken);

        var mediaUrls = dto.hinh_anh_urls?
            .Where(u => !string.IsNullOrWhiteSpace(u))
            .Select(u => u.Trim())
            .ToList() ?? [];

        if (mediaUrls.Count > 0)
        {
            await _baiVietRepository.DLAttachMediaUrlsAsync(
                entity,
                mediaUrls,
                dto.chu_de,
                utcNow,
                cancellationToken);
        }
    }

    /// <summary>Bật hoặc tắt lượt thích của người dùng hiện tại trên một bài viết.</summary>
    public async Task<KetQuaThichBaiVietDto> BLToggleLikeAsync(Guid baiVietId, CancellationToken cancellationToken)
    {
        _ = await LayBaiXemDuocAsync(baiVietId, cancellationToken);

        var actorId = ResolveActorId();
        var liked = await _giaoDich.ExecuteKhoaTaiKhoanAsync(
            [actorId], ct => DoiLuotThichAsync(baiVietId, actorId, ct), cancellationToken);

        var summaries = await _tuongTacRepository.DLGetSummariesByPostIdsAsync([baiVietId], actorId, cancellationToken);
        var totalLikes = summaries.TryGetValue(baiVietId, out var summary) ? summary.so_luot_thich : (liked ? 1 : 0);

        return new KetQuaThichBaiVietDto(baiVietId, liked, totalLikes);
    }

    /// <summary>Trả true khi sau lần bấm này là đang thích.</summary>
    private async Task<bool> DoiLuotThichAsync(Guid baiVietId, Guid actorId, CancellationToken cancellationToken)
    {
        var utcNow = TimeProvider.GetUtcNow().UtcDateTime;
        var existing = await _tuongTacRepository.DLFindLikeByUserAsync(baiVietId, actorId, cancellationToken);

        if (existing is null)
        {
            var interaction = new tuong_tac_bai_viet
            {
                bai_viet_id = baiVietId,
                tai_khoan_id = actorId,
                loai_tuong_tac = LoaiTuongTac.thich,
                noi_dung = null,
                tuong_tac_cha_id = null,
                ngay_tao = utcNow,
                ngay_xoa = null,
            };
            await _tuongTacRepository.DLInsertAsync(interaction, cancellationToken);
            return true;
        }

        if (existing.ngay_xoa is null)
        {
            existing.ngay_xoa = utcNow;
            await _tuongTacRepository.DLUpdateAsync(existing, cancellationToken);
            return false;
        }

        existing.ngay_xoa = null;
        existing.ngay_tao = utcNow;
        await _tuongTacRepository.DLUpdateAsync(existing, cancellationToken);
        return true;
    }

    /// <summary>Lấy danh sách bình luận còn hiệu lực của một bài viết.</summary>
    public async Task<IReadOnlyList<BinhLuanDto>> BLGetCommentsAsync(Guid baiVietId, CancellationToken cancellationToken)
    {
        _ = await LayBaiXemDuocAsync(baiVietId, cancellationToken);

        var comments = await _tuongTacRepository.DLGetCommentsByPostIdAsync(baiVietId, cancellationToken);
        var daBaoCao = await LayDaBaoCaoAsync(
            LoaiDoiTuongBaoCao.tuong_tac_bai_viet, comments.Select(c => c.Id).ToList(), cancellationToken);
        var daChan = await LayDaChanAsync(cancellationToken);
        comments = comments.Where(c => !daBaoCao.Contains(c.Id) && !daChan.Contains(c.tai_khoan_id)).ToList();
        if (comments.Count == 0)
        {
            return [];
        }

        var accountIds = comments.Select(c => c.tai_khoan_id).Distinct().ToList();
        var profiles = await _baiVietRepository.DLGetProfilesByAccountIdsAsync(accountIds, cancellationToken);
        var avatarFileIds = profiles.Values
            .Where(p => p.anh_dai_dien_tep_tin_id.HasValue)
            .Select(p => p.anh_dai_dien_tep_tin_id!.Value)
            .Distinct()
            .ToList();
        var avatarUrls = await ResolveFileUrlsAsync(avatarFileIds, cancellationToken);
        var hoTens = await LayHoTenChuaCoHoSoAsync(accountIds, profiles, cancellationToken);

        return comments.Select(c =>
        {
            var author = ResolveAuthorInfo(c.tai_khoan_id, null, profiles, avatarUrls, hoTens);
            return new BinhLuanDto(
                c.Id,
                c.bai_viet_id,
                c.tai_khoan_id,
                author.ten_hien_thi,
                author.anh_dai_dien_url,
                c.noi_dung ?? string.Empty,
                c.tuong_tac_cha_id,
                c.ngay_tao);
        }).ToList();
    }

    /// <summary>Thêm bình luận mới vào bài viết.</summary>
    public async Task<BinhLuanDto> BLAddCommentAsync(
        Guid baiVietId,
        BinhLuanCreateDto dto,
        CancellationToken cancellationToken)
    {
        await _commentValidator.ValidateOrThrowAsync(dto, cancellationToken);
        _ = await LayBaiXemDuocAsync(baiVietId, cancellationToken);

        if (dto.tuong_tac_cha_id is { } parentId)
        {
            var parent = await _tuongTacRepository.DLGetByIdAsync(parentId, cancellationToken);
            if (parent is null
                || parent.ngay_xoa is not null
                || parent.bai_viet_id != baiVietId
                || parent.loai_tuong_tac != LoaiTuongTac.binh_luan)
            {
                throw new BusinessRuleException(
                    "Bình luận cha không tồn tại hoặc không thuộc cùng bài viết.",
                    "INVALID_PARENT_COMMENT");
            }
        }

        var actorId = ResolveActorId();
        var utcNow = TimeProvider.GetUtcNow().UtcDateTime;
        var entity = new tuong_tac_bai_viet
        {
            Id = dto.ma_binh_luan_client ?? Guid.CreateVersion7(),
            bai_viet_id = baiVietId,
            tai_khoan_id = actorId,
            loai_tuong_tac = LoaiTuongTac.binh_luan,
            noi_dung = dto.noi_dung.Trim(),
            tuong_tac_cha_id = dto.tuong_tac_cha_id,
            ngay_tao = utcNow,
            ngay_xoa = null,
        };

        entity = await _giaoDich.ExecuteKhoaTaiKhoanAsync(
            [actorId],
            async ct =>
            {
                if (dto.ma_binh_luan_client is { } ma
                    && await _tuongTacRepository.DLGetByIdAsync(ma, ct) is { } daCo
                    && daCo.tai_khoan_id == actorId
                    && daCo.bai_viet_id == baiVietId)
                {
                    return daCo;
                }

                await _tuongTacRepository.DLInsertAsync(entity, ct);
                return entity;
            },
            cancellationToken);

        var profiles = await _baiVietRepository.DLGetProfilesByAccountIdsAsync([actorId], cancellationToken);
        var avatarFileIds = profiles.Values
            .Where(p => p.anh_dai_dien_tep_tin_id.HasValue)
            .Select(p => p.anh_dai_dien_tep_tin_id!.Value)
            .ToList();
        var avatarUrls = await ResolveFileUrlsAsync(avatarFileIds, cancellationToken);
        var hoTens = await LayHoTenChuaCoHoSoAsync([actorId], profiles, cancellationToken);
        var author = ResolveAuthorInfo(actorId, null, profiles, avatarUrls, hoTens);

        return new BinhLuanDto(
            entity.Id,
            entity.bai_viet_id,
            entity.tai_khoan_id,
            author.ten_hien_thi,
            author.anh_dai_dien_url,
            entity.noi_dung ?? string.Empty,
            entity.tuong_tac_cha_id,
            entity.ngay_tao);
    }

    protected override BaiVietDto BLToDto(bai_viet entity) => new(
        entity.Id,
        entity.tac_gia_id,
        new TacGiaBaiVietDto(
            entity.tac_gia_id,
            !string.IsNullOrWhiteSpace(entity.nguoi_tao) && !Guid.TryParse(entity.nguoi_tao.Trim(), out _)
                ? entity.nguoi_tao.Trim()
                : "Người dùng GymBase",
            null),
        entity.noi_dung,
        entity.loai_bai_viet.ToString(),
        entity.che_do_hien_thi.ToString(),
        entity.trang_thai.ToString(),
        InferTopic(entity.noi_dung, null),
        [],
        0,
        0,
        false,
        entity.ngay_dang,
        entity.ngay_tao,
        entity.ngay_chinh_sua);

    protected override bai_viet BLCreateEntity(BaiVietCreateDto dto)
    {
        var utcNow = TimeProvider.GetUtcNow().UtcDateTime;
        var hasText = ChuNhap.CoChu(dto.noi_dung);
        var hasMedia = (dto.hinh_anh_urls is { Count: > 0 } && dto.hinh_anh_urls.Any(u => !string.IsNullOrWhiteSpace(u)))
                       || dto.file_ids is { Count: > 0 };

        var postType = ParsePostType(dto.loai_bai_viet, hasText, hasMedia);
        var visibility = ParseVisibility(dto.che_do_hien_thi);
        var content = NormalizeContentWithTopic(dto.noi_dung, dto.chu_de, hasMedia);

        return new bai_viet
        {
            Id = dto.ma_bai_client ?? Guid.CreateVersion7(),
            tac_gia_id = ResolveActorId(),
            noi_dung = content,
            loai_bai_viet = postType,
            che_do_hien_thi = visibility,
            trang_thai = TrangThaiBaiViet.da_dang,
            ngay_dang = utcNow,
        };
    }

    protected override void BLApplyUpdate(bai_viet entity, BaiVietUpdateDto dto)
    {
        entity.noi_dung = ChuNhap.CoChu(dto.noi_dung) ? dto.noi_dung!.Trim() : null;
        entity.che_do_hien_thi = ParseVisibility(dto.che_do_hien_thi);

        // Tác giả chỉ chuyển giữa nháp và đã đăng. Bài bị Admin ẩn thì tác giả không tự mở lại được.
        if (Enum.TryParse<TrangThaiBaiViet>(dto.trang_thai.Trim(), ignoreCase: true, out var status)
            && TacGiaDoiDuoc(status)
            && TacGiaDoiDuoc(entity.trang_thai))
        {
            entity.trang_thai = status;
        }
    }

    private static bool TacGiaDoiDuoc(TrangThaiBaiViet trangThai) =>
        trangThai is TrangThaiBaiViet.nhap or TrangThaiBaiViet.da_dang;

    private async Task<IReadOnlySet<Guid>> LayDaBaoCaoAsync(
        LoaiDoiTuongBaoCao loai, IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken) =>
        CurrentUser.UserId is { } userId
            ? await _baoCaoRepository.DLFindReportedIdsAsync(userId, loai, ids, cancellationToken)
            : new HashSet<Guid>();

    private async Task<IReadOnlyCollection<Guid>> LayDaChanAsync(CancellationToken cancellationToken) =>
        CurrentUser.UserId is { } userId
            ? await _baiVietRepository.DLGetBlockedIdsAsync(userId, cancellationToken)
            : [];

    /// <summary>Bài người gọi được xem, cùng quy tắc với <see cref="BaiVietFileTruyCapPolicy"/>.</summary>
    /// <exception cref="NotFoundException">
    /// Không có bài, hoặc bài nháp, đã ẩn, riêng tư, chỉ cho người theo dõi mà người gọi không theo dõi, hoặc của người đã chặn nhau
    /// (không lộ là có tồn tại).
    /// </exception>
    private async Task<bai_viet> LayBaiXemDuocAsync(Guid id, CancellationToken cancellationToken)
    {
        var baiViet = await BLGetEntityOrThrowAsync(id, cancellationToken);
        if (baiViet.tac_gia_id == CurrentUser.UserId)
        {
            return baiViet;
        }

        var xemDuoc = await _baiVietRepository.DLFindViewableIdsAsync(CurrentUser.UserId, [id], cancellationToken);
        return xemDuoc.Contains(id) ? baiViet : throw BLNotFound();
    }

    /// <exception cref="ForbiddenException">Người gọi không phải tác giả.</exception>
    private async Task<bai_viet> KiemTacGiaAsync(Guid id, CancellationToken cancellationToken)
    {
        var baiViet = await LayBaiXemDuocAsync(id, cancellationToken);
        if (baiViet.tac_gia_id != CurrentUser.UserId)
        {
            throw new ForbiddenException("Bạn chỉ sửa hoặc xóa được bài viết của mình.");
        }

        return baiViet;
    }

    /// <summary>Dựng DTO cho các bài đã lọc quyền xem, giữ nguyên thứ tự (dùng cho tìm kiếm).</summary>
    public Task<IReadOnlyList<BaiVietDto>> BLDungDtoAsync(IReadOnlyList<bai_viet> posts, CancellationToken cancellationToken) =>
        EnrichPostsAsync(posts, cancellationToken);

    /// <summary>URL của các ảnh đại diện.</summary>
    public Task<IReadOnlyDictionary<Guid, string>> BLLayUrlAnhAsync(IReadOnlyCollection<Guid> fileIds, CancellationToken cancellationToken) =>
        ResolveFileUrlsAsync(fileIds, cancellationToken);

    private Guid ResolveActorId() => CurrentUser.UserId ?? throw new UnauthorizedException();

    private async Task<IReadOnlyList<BaiVietDto>> EnrichPostsAsync(
        IReadOnlyList<bai_viet> posts,
        CancellationToken cancellationToken,
        string? explicitTopic = null)
    {
        if (posts.Count == 0)
        {
            return [];
        }

        var postIds = posts.Select(p => p.Id).Distinct().ToList();
        var authorIds = posts.Select(p => p.tac_gia_id).Distinct().ToList();
        var viewerId = CurrentUser.UserId ?? throw new UnauthorizedException();

        var mediaByPost = await _baiVietRepository.DLGetMediaByPostIdsAsync(postIds, cancellationToken);
        var summariesByPost = await _tuongTacRepository.DLGetSummariesByPostIdsAsync(postIds, viewerId, cancellationToken);
        var profilesByAccount = await _baiVietRepository.DLGetProfilesByAccountIdsAsync(authorIds, cancellationToken);
        var daLuu = await _baiVietRepository.DLGetSavedIdsAsync(viewerId, postIds, cancellationToken);

        var avatarFileIds = profilesByAccount.Values
            .Where(p => p.anh_dai_dien_tep_tin_id.HasValue)
            .Select(p => p.anh_dai_dien_tep_tin_id!.Value)
            .Distinct()
            .ToList();
        var avatarUrlsByFile = await ResolveFileUrlsAsync(avatarFileIds, cancellationToken);
        var hoTenByAccount = await LayHoTenChuaCoHoSoAsync(authorIds, profilesByAccount, cancellationToken);

        var storedFileIds = mediaByPost.Values.SelectMany(f => f).Where(IsStoredFile).Select(f => f.Id).ToList();
        var signedMedia = await _fileUrls.BLLayUrlsAsync(viewerId, storedFileIds, cancellationToken);

        var result = new List<BaiVietDto>(posts.Count);
        foreach (var post in posts)
        {
            var files = mediaByPost.TryGetValue(post.Id, out var attached) ? attached : [];
            var attachedMedia = files
                .Select(f => ResolveMedia(f, signedMedia))
                .Where(m => m.Url is not null)
                .ToList();
            var imageUrls = attachedMedia.Select(m => m.Url!).ToList();
            var imageMeta = attachedMedia.Select(m => m.Meta).ToList();
            var fileTopic = files.FirstOrDefault(f => !string.IsNullOrWhiteSpace(f.muc_dich))?.muc_dich;
            var topic = explicitTopic ?? fileTopic ?? InferTopic(post.noi_dung, null);

            var summary = summariesByPost.TryGetValue(post.Id, out var s)
                ? s
                : new PostInteractionSummary(0, 0, false);

            var author = ResolveAuthorInfo(post.tac_gia_id, post.nguoi_tao, profilesByAccount, avatarUrlsByFile, hoTenByAccount);

            result.Add(new BaiVietDto(
                post.Id,
                post.tac_gia_id,
                author,
                post.noi_dung,
                post.loai_bai_viet.ToString(),
                post.che_do_hien_thi.ToString(),
                post.trang_thai.ToString(),
                topic,
                imageUrls,
                summary.so_luot_thich,
                summary.so_binh_luan,
                summary.da_thich,
                post.ngay_dang,
                post.ngay_tao,
                post.ngay_chinh_sua,
                imageMeta,
                daLuu.Contains(post.Id)));
        }

        return result;
    }

    /// <summary>
    /// URL và thông tin đi kèm của một tệp đính kèm: tệp lưu ở MinIO/S3 lấy URL ký (không có URL, tức người xem không được phép, thì bỏ qua),
    /// dòng "external" lấy URL ngoài và không có <c>file_id</c> hay blurhash.
    /// </summary>
    private static (string? Url, BaiVietAnhMetaDto Meta) ResolveMedia(
        tep_tin file,
        IReadOnlyDictionary<Guid, FileUrlDto> signedMedia)
    {
        if (!IsStoredFile(file))
        {
            return (ExtractExternalUrl(file), new BaiVietAnhMetaDto(null, null, null));
        }

        var trangThai = file.trang_thai_kiem_duyet.ToString();
        return signedMedia.TryGetValue(file.Id, out var signed)
            ? (signed.Url, new BaiVietAnhMetaDto(file.Id, signed.Blurhash, trangThai))
            : (null, new BaiVietAnhMetaDto(file.Id, null, trangThai));
    }

    private static bool CoTenHienThi(ho_so_nguoi_dung profile) =>
        !string.IsNullOrWhiteSpace(profile.ten_hien_thi) && !Guid.TryParse(profile.ten_hien_thi.Trim(), out _);

    /// <summary>
    /// Họ tên tài khoản của những người chưa có tên trên hồ sơ (đăng ký xong nhưng chưa lập hồ sơ),
    /// để bài viết và bình luận của họ vẫn hiện đúng tên. Tài khoản đã xóa thì bỏ qua.
    /// </summary>
    private async Task<IReadOnlyDictionary<Guid, string>> LayHoTenChuaCoHoSoAsync(
        IReadOnlyCollection<Guid> accountIds,
        IReadOnlyDictionary<Guid, ho_so_nguoi_dung> profiles,
        CancellationToken cancellationToken)
    {
        var chuaCoTen = accountIds
            .Where(id => !profiles.TryGetValue(id, out var profile) || !CoTenHienThi(profile))
            .Distinct()
            .ToList();
        if (chuaCoTen.Count == 0)
        {
            return new Dictionary<Guid, string>();
        }

        return (await _taiKhoans.BLLayTomTatAsync(chuaCoTen, cancellationToken)).Values
            .Where(t => !t.DaXoa && !string.IsNullOrWhiteSpace(t.HoTen))
            .ToDictionary(t => t.Id, t => t.HoTen.Trim());
    }

    private static TacGiaBaiVietDto ResolveAuthorInfo(
        Guid accountId,
        string? customCreatorName,
        IReadOnlyDictionary<Guid, ho_so_nguoi_dung> profiles,
        IReadOnlyDictionary<Guid, string> avatarUrls,
        IReadOnlyDictionary<Guid, string> hoTens)
    {
        // 1. Ưu tiên tên hiển thị từ hồ sơ người dùng nếu có và không phải dạng Guid
        if (profiles.TryGetValue(accountId, out var profile) && CoTenHienThi(profile))
        {
            var avatarUrl = profile.anh_dai_dien_tep_tin_id is { } fileId
                            && avatarUrls.TryGetValue(fileId, out var url)
                ? url
                : null;

            return new TacGiaBaiVietDto(accountId, profile.ten_hien_thi.Trim(), avatarUrl);
        }

        // 2. Nếu có tên tùy chỉnh hợp lệ (ví dụ tên từ seed data không phải từ khóa seed hay Guid)
        var hasValidCustomName = !string.IsNullOrWhiteSpace(customCreatorName)
                                 && !SystemSeedUserNames.Contains(customCreatorName.Trim())
                                 && !Guid.TryParse(customCreatorName.Trim(), out _);

        if (hasValidCustomName)
        {
            var avatarUrl = profiles.TryGetValue(accountId, out var prof)
                            && prof.anh_dai_dien_tep_tin_id is { } fileId
                            && avatarUrls.TryGetValue(fileId, out var url)
                ? url
                : null;
            return new TacGiaBaiVietDto(accountId, customCreatorName!.Trim(), avatarUrl);
        }

        // 3. Chưa lập hồ sơ thì lấy họ tên lúc đăng ký tài khoản
        if (hoTens.TryGetValue(accountId, out var hoTen))
        {
            return new TacGiaBaiVietDto(accountId, hoTen, null);
        }

        // 4. Fallback mặc định
        return new TacGiaBaiVietDto(accountId, "Người dùng GymBase", null);
    }

    /// <summary>Tệp do người dùng tải lên (lưu ở MinIO/S3, đọc qua URL ký) khác với dòng "external" giữ URL ngoài của nội dung mẫu.</summary>
    private static bool IsStoredFile(tep_tin file) =>
        !string.Equals(file.s3_bucket, "external", StringComparison.OrdinalIgnoreCase);

    /// <summary>URL ngoài (http/https) của nội dung mẫu; dòng "external" không có URL hợp lệ thì bỏ qua.</summary>
    private static string? ExtractExternalUrl(tep_tin file)
    {
        var key = file.s3_key;
        var hashIndex = key.IndexOf("#tep=", StringComparison.Ordinal);
        if (hashIndex > 0)
        {
            key = key[..hashIndex];
        }

        return key.StartsWith("http://", StringComparison.OrdinalIgnoreCase)
               || key.StartsWith("https://", StringComparison.OrdinalIgnoreCase)
            ? key
            : null;
    }

    /// <summary>
    /// URL của các file (ảnh đại diện): file lưu ở MinIO/S3 lấy URL ký sau khi kiểm quyền, file "external" lấy URL ngoài đã lưu.
    /// </summary>
    private async Task<IReadOnlyDictionary<Guid, string>> ResolveFileUrlsAsync(
        IReadOnlyCollection<Guid> fileIds, CancellationToken cancellationToken)
    {
        if (fileIds.Count == 0)
        {
            return new Dictionary<Guid, string>();
        }

        var viewerId = CurrentUser.UserId ?? throw new UnauthorizedException();
        var external = await _baiVietRepository.DLGetAvatarUrlsByFileIdsAsync(fileIds, cancellationToken);
        var signed = await _fileUrls.BLLayUrlsAsync(viewerId, fileIds, cancellationToken);

        var result = new Dictionary<Guid, string>(external);
        foreach (var (id, url) in signed)
        {
            result[id] = url.Url;
        }

        return result;
    }

    private static CheDoHienThi ParseVisibility(string raw) =>
        raw.Trim().ToLowerInvariant() switch
        {
            "public" or nameof(CheDoHienThi.cong_khai) => CheDoHienThi.cong_khai,
            "followers" or nameof(CheDoHienThi.nguoi_theo_doi) => CheDoHienThi.nguoi_theo_doi,
            "private" or nameof(CheDoHienThi.rieng_tu) => CheDoHienThi.rieng_tu,
            _ => CheDoHienThi.cong_khai,
        };

    private static LoaiBaiViet ParsePostType(string? raw, bool hasText, bool hasMedia)
    {
        if (!string.IsNullOrWhiteSpace(raw)
            && Enum.TryParse<LoaiBaiViet>(raw.Trim(), ignoreCase: true, out var parsed))
        {
            return parsed;
        }

        if (hasText && hasMedia)
        {
            return LoaiBaiViet.hon_hop;
        }

        if (hasMedia)
        {
            return LoaiBaiViet.hinh_anh;
        }

        return LoaiBaiViet.van_ban;
    }

    private static string? NormalizeContentWithTopic(string? content, string? topic, bool hasMedia)
    {
        if (!ChuNhap.CoChu(content))
        {
            return null;
        }

        var trimmed = content!.Trim();
        if (hasMedia || string.IsNullOrWhiteSpace(topic))
        {
            return trimmed;
        }

        var tag = topic.Trim().ToLowerInvariant() switch
        {
            "meal-prep" => "#mealprep",
            "tips" => "#meohay",
            "knowledge" => "#kienthuc",
            "progress" => "#tiendo",
            "workout" => "#tapluyen",
            _ => null,
        };

        if (tag is not null && !trimmed.Contains(tag, StringComparison.OrdinalIgnoreCase))
        {
            return $"{trimmed} {tag}";
        }

        return trimmed;
    }

    private static string InferTopic(string? content, string? fallback)
    {
        if (!string.IsNullOrWhiteSpace(fallback))
        {
            return fallback.Trim();
        }

        if (string.IsNullOrWhiteSpace(content))
        {
            return "workout";
        }

        if (content.Contains("Meal prep", StringComparison.OrdinalIgnoreCase)
            || content.Contains("#mealprep", StringComparison.OrdinalIgnoreCase)
            || content.Contains("siết mỡ", StringComparison.OrdinalIgnoreCase))
        {
            return "meal-prep";
        }

        if (content.Contains("#meohay", StringComparison.OrdinalIgnoreCase)
            || content.Contains("#kienthuc", StringComparison.OrdinalIgnoreCase)
            || content.Contains("Mẹo", StringComparison.OrdinalIgnoreCase)
            || content.Contains("protein", StringComparison.OrdinalIgnoreCase))
        {
            return "knowledge";
        }

        return "workout";
    }
}
