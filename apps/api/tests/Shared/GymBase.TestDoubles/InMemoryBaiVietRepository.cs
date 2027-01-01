using GymBase.Base.Exceptions;
using GymBase.Base.Paging;
using GymBase.DLBiz.Contract;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.TestDoubles;

/// <summary><see cref="IBaiVietRepository"/> trong bộ nhớ dùng cho unit/integration test.</summary>
public sealed class InMemoryBaiVietRepository(
    InMemoryStore<bai_viet> store,
    InMemoryStore<bao_cao_vi_pham>? baoCaos = null,
    InMemoryTheoDoiStore? theoDois = null,
    InMemoryStore<tuong_tac_bai_viet>? tuongTacs = null)
    : InMemoryBaseRepository<bai_viet>(store), IBaiVietRepository
{
    private readonly List<tep_tin> _files = [];
    private readonly Dictionary<Guid, ho_so_nguoi_dung> _profiles = new();

    protected override IEnumerable<string?> GetSearchValues(bai_viet entity) => [entity.noi_dung];

    protected override QueryColumns<bai_viet> AllowedColumns => BaiVietQueryColumns.Allowed;

    public void SeedProfile(ho_so_nguoi_dung profile) => _profiles[profile.tai_khoan_id] = profile;

    /// <summary>Thêm một tệp đã upload (lưu ở kho, không phải URL ngoài) gắn vào bài viết, như khi <c>IFileLienKet</c> đã gắn.</summary>
    public void AddUploadedFile(
        Guid postId, Guid fileId, int order, TrangThaiKiemDuyet kiemDuyet = TrangThaiKiemDuyet.da_duyet) => _files.Add(new tep_tin
    {
        Id = fileId,
        nguoi_tai_len_id = Guid.NewGuid(),
        loai_doi_tuong = LoaiDoiTuongTepTin.bai_viet,
        doi_tuong_id = postId,
        muc_dich = "post",
        s3_bucket = "gymbase-files",
        s3_key = $"post/2026/11/{fileId}.jpg",
        loai_mime = "image/jpeg",
        kich_thuoc_byte = 1,
        che_do_truy_cap = CheDoTruyCap.cong_khai,
        trang_thai = TrangThaiTepTin.da_lien_ket,
        trang_thai_kiem_duyet = kiemDuyet,
        thu_tu_hien_thi = order,
        ngay_tao = DateTime.UtcNow,
    });

    private readonly List<(Guid TaiKhoan, Guid Bai, DateTime Ngay)> _luu = [];

    public Task DLSavePostAsync(Guid taiKhoanId, Guid baiVietId, DateTime ngayLuu, CancellationToken cancellationToken)
    {
        if (!_luu.Any(l => l.TaiKhoan == taiKhoanId && l.Bai == baiVietId))
        {
            _luu.Add((taiKhoanId, baiVietId, ngayLuu));
        }

        return Task.CompletedTask;
    }

    public Task DLUnsavePostAsync(Guid taiKhoanId, Guid baiVietId, CancellationToken cancellationToken)
    {
        _luu.RemoveAll(l => l.TaiKhoan == taiKhoanId && l.Bai == baiVietId);
        return Task.CompletedTask;
    }

    public Task<IReadOnlyCollection<Guid>> DLGetSavedIdsAsync(
        Guid taiKhoanId, IReadOnlyCollection<Guid> postIds, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyCollection<Guid>>(
            _luu.Where(l => l.TaiKhoan == taiKhoanId && postIds.Contains(l.Bai)).Select(l => l.Bai).ToHashSet());

    public Task<IReadOnlyList<BaiDaLuu>> DLGetSavedAsync(
        Guid taiKhoanId, ConTroDaLuu? sau, int soLuong, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<BaiDaLuu>>(_luu
            .Where(l => l.TaiKhoan == taiKhoanId)
            .OrderByDescending(l => l.Ngay)
            .ThenBy(l => l.Bai)
            .Where(l => sau is null || l.Ngay < sau.ngay_luu || (l.Ngay == sau.ngay_luu && l.Bai.CompareTo(sau.id) > 0))
            .Join(XemDuoc(taiKhoanId), l => l.Bai, p => p.Id, (l, p) => new BaiDaLuu(p, l.Ngay))
            .Take(soLuong)
            .ToList());

    public Task DLDeleteSavesByPostIdAsync(Guid baiVietId, CancellationToken cancellationToken)
    {
        _luu.RemoveAll(l => l.Bai == baiVietId);
        return Task.CompletedTask;
    }

    /// <summary>Như khóa ngoại RESTRICT của MySQL: còn lượt lưu hoặc tương tác thì không xóa được.</summary>
    public override Task<bool> DLDeleteAsync(Guid id, CancellationToken cancellationToken) =>
        _luu.Any(l => l.Bai == id) || tuongTacs?.All().Any(t => t.bai_viet_id == id) == true
            ? throw new ConflictException("Không xóa được vì dữ liệu đang được dùng ở nơi khác.", ErrorCodes.InUse)
            : base.DLDeleteAsync(id, cancellationToken);

    /// <summary>Cùng quy tắc với <c>BaiVietRepository.CoQuyenXemAsync</c>.</summary>
    private IEnumerable<bai_viet> CoQuyenXem(Guid? nguoiXemId) => Store.All()
        .Where(p => p.trang_thai == TrangThaiBaiViet.da_dang)
        .Where(p => p.che_do_hien_thi == CheDoHienThi.cong_khai
            || p.tac_gia_id == nguoiXemId
            || (p.che_do_hien_thi == CheDoHienThi.nguoi_theo_doi
                && nguoiXemId is { } id && theoDois?.Exists(id, p.tac_gia_id) == true))
        .Where(p => !_chan.Any(c => (c.Item1 == nguoiXemId && c.Item2 == p.tac_gia_id)
            || (c.Item2 == nguoiXemId && c.Item1 == p.tac_gia_id)));

    /// <summary>Cùng quy tắc với <c>BaiVietRepository.XemDuocAsync</c>.</summary>
    private IEnumerable<bai_viet> XemDuoc(Guid? nguoiXemId) => CoQuyenXem(nguoiXemId)
        .Where(p => baoCaos?.All().Any(b => b.nguoi_bao_cao_id == nguoiXemId
            && b.loai_doi_tuong == LoaiDoiTuongBaoCao.bai_viet && b.doi_tuong_id == p.Id) != true);

    public Task<int> DLCountByTacGiaAsync(Guid tacGiaId, Guid? nguoiXemId, CancellationToken cancellationToken) =>
        Task.FromResult(XemDuoc(nguoiXemId).Count(p => p.tac_gia_id == tacGiaId));

    public Task<IReadOnlyList<bai_viet>> DLGetByTacGiaAsync(
        Guid tacGiaId, Guid? nguoiXemId, int limit, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<bai_viet>>(XemDuoc(nguoiXemId)
            .Where(p => p.tac_gia_id == tacGiaId)
            .OrderByDescending(p => p.ngay_tao)
            .Take(Math.Clamp(limit, 1, 50))
            .ToList());

    public Task<IReadOnlySet<Guid>> DLFindViewableIdsAsync(
        Guid? nguoiXemId, IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlySet<Guid>>(CoQuyenXem(nguoiXemId).Select(p => p.Id).Where(ids.Contains).ToHashSet());

    private readonly List<(Guid, Guid)> _chan = [];

    public void SeedBlock(Guid nguoiChan, Guid nguoiBiChan) => _chan.Add((nguoiChan, nguoiBiChan));

    public Task<IReadOnlyCollection<Guid>> DLGetBlockedIdsAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyCollection<Guid>>(_chan
            .Where(c => c.Item1 == taiKhoanId || c.Item2 == taiKhoanId)
            .Select(c => c.Item1 == taiKhoanId ? c.Item2 : c.Item1)
            .ToList());

    public async Task<IReadOnlyList<bai_viet>> DLGetFeedAsync(
        string? tab, Guid? currentUserId, ConTroBaiViet? sau, int boQua, int soLuong, CancellationToken cancellationToken)
    {
        var tatCa = await DLGetFeedPagingAsync(tab, currentUserId, new PagingRequest { page_size = 100 }, cancellationToken);
        return tatCa.data
            .OrderByDescending(p => p.ngay_dang)
            .ThenBy(p => p.Id)
            .Where(p => sau is null || p.ngay_dang < sau.ngay_dang || (p.ngay_dang == sau.ngay_dang && p.Id.CompareTo(sau.id) > 0))
            .Skip(boQua)
            .Take(soLuong)
            .ToList();
    }

    public Task<PagingResult<bai_viet>> DLGetFeedPagingAsync(
        string? tab,
        Guid? currentUserId,
        PagingRequest request,
        CancellationToken cancellationToken)
    {
        var normalized = request.Normalize();
        var items = XemDuoc(currentUserId);

        if (normalized.search is { Length: > 0 } search)
        {
            items = items.Where(p => p.noi_dung != null && p.noi_dung.Contains(search, StringComparison.OrdinalIgnoreCase));
        }

        var normalizedTab = tab?.Trim().ToLowerInvariant();
        if (normalizedTab == "workout")
        {
            items = items.Where(p =>
                _files.Any(f => f.doi_tuong_id == p.Id && f.muc_dich == "workout")
                || (p.noi_dung != null && (
                    p.noi_dung.Contains("Push", StringComparison.OrdinalIgnoreCase)
                    || p.noi_dung.Contains("tập", StringComparison.OrdinalIgnoreCase)
                    || p.noi_dung.Contains("#tapluyen", StringComparison.OrdinalIgnoreCase)
                    || p.noi_dung.Contains("#workout", StringComparison.OrdinalIgnoreCase))));
        }
        else if (normalizedTab is "knowledge" or "meal-prep" or "tips" or "progress")
        {
            items = items.Where(p =>
                _files.Any(f => f.doi_tuong_id == p.Id && f.muc_dich is "knowledge" or "meal-prep" or "tips" or "progress")
                || (p.noi_dung != null && (
                    p.noi_dung.Contains("Meal prep", StringComparison.OrdinalIgnoreCase)
                    || p.noi_dung.Contains("siết mỡ", StringComparison.OrdinalIgnoreCase)
                    || p.noi_dung.Contains("#mealprep", StringComparison.OrdinalIgnoreCase)
                    || p.noi_dung.Contains("#kienthuc", StringComparison.OrdinalIgnoreCase)
                    || p.noi_dung.Contains("#meohay", StringComparison.OrdinalIgnoreCase))));
        }

        var list = items
            .OrderByDescending(p => p.ngay_dang ?? p.ngay_tao)
            .ThenByDescending(p => p.Id)
            .ToList();

        var page = list.Skip(normalized.Skip).Take(normalized.page_size).ToList();
        return Task.FromResult(new PagingResult<bai_viet>(page, normalized.page, normalized.page_size, list.Count));
    }

    public Task<IReadOnlyDictionary<Guid, IReadOnlyList<tep_tin>>> DLGetMediaByPostIdsAsync(
        IReadOnlyCollection<Guid> postIds,
        CancellationToken cancellationToken)
    {
        var dict = _files
            .Where(f => f.loai_doi_tuong == LoaiDoiTuongTepTin.bai_viet && f.doi_tuong_id.HasValue && postIds.Contains(f.doi_tuong_id.Value))
            .OrderBy(f => f.thu_tu_hien_thi ?? 0)
            .GroupBy(f => f.doi_tuong_id!.Value)
            .ToDictionary(g => g.Key, g => (IReadOnlyList<tep_tin>)g.ToList());

        return Task.FromResult<IReadOnlyDictionary<Guid, IReadOnlyList<tep_tin>>>(dict);
    }

    public Task DLAttachMediaUrlsAsync(
        bai_viet post,
        IReadOnlyList<string> mediaUrls,
        string? chuDe,
        DateTime utcNow,
        CancellationToken cancellationToken)
    {
        var purpose = string.IsNullOrWhiteSpace(chuDe) ? "workout" : chuDe.Trim();
        for (var i = 0; i < mediaUrls.Count; i++)
        {
            var raw = mediaUrls[i]?.Trim();
            if (string.IsNullOrEmpty(raw))
            {
                continue;
            }

            var fileId = Guid.CreateVersion7();
            _files.Add(new tep_tin
            {
                Id = fileId,
                nguoi_tai_len_id = post.tac_gia_id,
                loai_doi_tuong = LoaiDoiTuongTepTin.bai_viet,
                doi_tuong_id = post.Id,
                muc_dich = purpose,
                s3_bucket = "external",
                s3_key = $"{raw}#tep={fileId:N}",
                ten_tep_goc = $"post-{i + 1}.jpg",
                loai_mime = "image/jpeg",
                kich_thuoc_byte = 0,
                che_do_truy_cap = CheDoTruyCap.cong_khai,
                trang_thai = TrangThaiTepTin.da_lien_ket,
                thu_tu_hien_thi = i + 1,
                ngay_tao = utcNow,
                ngay_xac_nhan = utcNow,
            });
        }

        return Task.CompletedTask;
    }

    public Task<IReadOnlyDictionary<Guid, ho_so_nguoi_dung>> DLGetProfilesByAccountIdsAsync(
        IReadOnlyCollection<Guid> accountIds,
        CancellationToken cancellationToken)
    {
        var result = accountIds
            .Where(_profiles.ContainsKey)
            .ToDictionary(id => id, id => _profiles[id]);
        return Task.FromResult<IReadOnlyDictionary<Guid, ho_so_nguoi_dung>>(result);
    }

    public Task<IReadOnlyDictionary<Guid, string>> DLGetAvatarUrlsByFileIdsAsync(
        IReadOnlyCollection<Guid> fileIds,
        CancellationToken cancellationToken)
    {
        var result = _files
            .Where(f => fileIds.Contains(f.Id))
            .Select(f => (f.Id, Url: f.s3_key.Split("#tep=")[0]))
            .Where(x => x.Url.StartsWith("http", StringComparison.OrdinalIgnoreCase))
            .ToDictionary(x => x.Id, x => x.Url);
        return Task.FromResult<IReadOnlyDictionary<Guid, string>>(result);
    }

    public Task<IReadOnlyList<bai_viet>> DLFindByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<bai_viet>>(Store.All().Where(b => ids.Contains(b.Id)).ToList());
}
