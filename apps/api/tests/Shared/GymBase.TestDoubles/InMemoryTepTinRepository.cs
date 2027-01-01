using GymBase.Base.Crud;
using GymBase.Base.Paging;
using GymBase.DLFile.Contract;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.TestDoubles;

public sealed class InMemoryTepTinRepository : InMemoryBaseRepository<tep_tin>, ITepTinRepository
{
    private readonly GiaLapSuCo? _suCo;

    public InMemoryTepTinRepository(InMemoryStore<tep_tin> store, GiaLapSuCo? suCo = null) : base(store)
    {
        _suCo = suCo;
    }

    Task<bool> IBaseRepository<tep_tin>.DLUpdateAsync(tep_tin entity, CancellationToken cancellationToken) =>
        (_suCo?.LoiKhiGoTep == entity.Id && entity.doi_tuong_id is null)
            || (_suCo?.LoiKhiGanTep == entity.Id && entity.doi_tuong_id is not null)
            ? throw new InvalidOperationException("Database lỗi (giả lập).")
            : DLUpdateAsync(entity, cancellationToken);

    protected override IEnumerable<string?> GetSearchValues(tep_tin entity) =>
        [entity.ten_tep_goc, entity.s3_key, entity.muc_dich];

    protected override QueryColumns<tep_tin> AllowedColumns => TepTinQueryColumns.Allowed;

    public Task<IReadOnlyList<tep_tin>> DLFindPendingProcessingAsync(DateTime nhanTruoc, int soLuong, CancellationToken ct = default)
    {
        var list = Store.All()
            .Where(t => t.trang_thai_xu_ly == TrangThaiXuLyTepTin.cho_xu_ly
                        || (t.trang_thai_xu_ly == TrangThaiXuLyTepTin.dang_xu_ly && t.ngay_bat_dau_xu_ly < nhanTruoc)
                        || (!t.co_anh_xem_truoc
                            && t.trang_thai is TrangThaiTepTin.da_tai_len or TrangThaiTepTin.da_lien_ket
                            && t.trang_thai_xu_ly is TrangThaiXuLyTepTin.khong_can or TrangThaiXuLyTepTin.xong
                            && t.loai_mime is "image/jpeg" or "image/png" or "image/webp" or "video/mp4" or "video/quicktime"))
            .OrderBy(t => t.ngay_tao)
            .Take(soLuong)
            .ToList();
        return Task.FromResult<IReadOnlyList<tep_tin>>(list);
    }

    public Task<bool> DLTryClaimProcessingAsync(tep_tin daThay, DateTime now, CancellationToken ct = default)
    {
        lock (Store)
        {
            var hienTai = Store.Find(daThay.Id);
            if (hienTai == null || hienTai.trang_thai_xu_ly != daThay.trang_thai_xu_ly || hienTai.ngay_bat_dau_xu_ly != daThay.ngay_bat_dau_xu_ly)
            {
                return Task.FromResult(false);
            }

            hienTai.trang_thai_xu_ly = TrangThaiXuLyTepTin.dang_xu_ly;
            hienTai.ngay_bat_dau_xu_ly = now;
            return Task.FromResult(Store.TryReplace(hienTai));
        }
    }

    public Task<IReadOnlyList<tep_tin>> DLFindStaleAsync(
        DateTime choTaiLenTruoc, DateTime daTaiLenTruoc, int soLuong, CancellationToken ct = default)
    {
        var list = Store.All()
            .Where(t => ((t.trang_thai is TrangThaiTepTin.cho_tai_len or TrangThaiTepTin.loi) && t.ngay_tao < choTaiLenTruoc)
                        || (t.trang_thai == TrangThaiTepTin.da_tai_len && (t.ngay_xac_nhan ?? t.ngay_tao) < daTaiLenTruoc))
            .OrderBy(t => t.ngay_tao)
            .Take(soLuong)
            .ToList();
        return Task.FromResult<IReadOnlyList<tep_tin>>(list);
    }

    public Task<IReadOnlyList<tep_tin>> DLFindByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyList<tep_tin>>(Store.All().Where(t => ids.Contains(t.Id)).ToList());

    public Task<IReadOnlyList<tep_tin>> DLFindByUploaderSinceAsync(
        Guid nguoiTaiLenId, DateTime tuNgayUtc, CancellationToken ct = default)
    {
        var list = Store.All().Where(t => t.nguoi_tai_len_id == nguoiTaiLenId && t.ngay_tao >= tuNgayUtc).ToList();
        return Task.FromResult<IReadOnlyList<tep_tin>>(list);
    }

    public Task<IReadOnlyList<tep_tin>> DLFindLinkedAsync(
        LoaiDoiTuongTepTin loaiDoiTuong, Guid doiTuongId, string mucDich, CancellationToken ct = default)
    {
        var list = Store.All()
            .Where(t => t.loai_doi_tuong == loaiDoiTuong && t.doi_tuong_id == doiTuongId && t.muc_dich == mucDich
                && t.trang_thai == TrangThaiTepTin.da_lien_ket)
            .OrderByDescending(t => t.ngay_tao)
            .ToList();

        return Task.FromResult<IReadOnlyList<tep_tin>>(list);
    }

    public Task<IReadOnlyList<tep_tin>> DLFindByObjectAsync(
        LoaiDoiTuongTepTin loaiDoiTuong, Guid doiTuongId, CancellationToken ct = default)
    {
        var list = Store.All()
            .Where(t => t.loai_doi_tuong == loaiDoiTuong && t.doi_tuong_id == doiTuongId
                && t.trang_thai == TrangThaiTepTin.da_lien_ket)
            .ToList();
        return Task.FromResult<IReadOnlyList<tep_tin>>(list);
    }

    public Task<IReadOnlyList<tep_tin>> DLFindByModerationStatusesAsync(
        IReadOnlyCollection<TrangThaiKiemDuyet> trangThais,
        string? loaiMedia,
        CheDoTruyCap? cheDoTruyCap,
        int toiDa,
        CancellationToken ct = default)
    {
        IEnumerable<tep_tin> query = Store.All()
            .Where(t => trangThais.Contains(t.trang_thai_kiem_duyet)
                        && t.trang_thai != TrangThaiTepTin.cho_tai_len
                        && t.trang_thai != TrangThaiTepTin.da_xoa);

        if (string.Equals(loaiMedia, "anh", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(t => t.loai_mime.StartsWith("image/", StringComparison.OrdinalIgnoreCase));
        }
        else if (string.Equals(loaiMedia, "video", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(t => t.loai_mime.StartsWith("video/", StringComparison.OrdinalIgnoreCase));
        }

        if (cheDoTruyCap.HasValue)
        {
            query = query.Where(t => t.che_do_truy_cap == cheDoTruyCap.Value);
        }

        return Task.FromResult<IReadOnlyList<tep_tin>>(query.OrderBy(t => t.ngay_tao).Take(Math.Clamp(toiDa, 1, 500)).ToList());
    }

    public Task<IReadOnlyDictionary<TrangThaiKiemDuyet, int>> DLCountByModerationStatusAsync(CancellationToken ct = default)
    {
        var dict = Store.All()
            .Where(t => t.trang_thai != TrangThaiTepTin.cho_tai_len && t.trang_thai != TrangThaiTepTin.da_xoa)
            .GroupBy(t => t.trang_thai_kiem_duyet)
            .ToDictionary(g => g.Key, g => g.Count());
        return Task.FromResult<IReadOnlyDictionary<TrangThaiKiemDuyet, int>>(dict);
    }

    // Bản giả không có bảng tài khoản: test xóa tài khoản đặt danh sách này.
    public HashSet<Guid> TaiKhoanDaXoa { get; } = [];

    public Task<IReadOnlyList<tep_tin>> DLFindCuaTaiKhoanDaXoaAsync(int soLuong, CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyList<tep_tin>>(Store.All()
            .Where(t => t.trang_thai != TrangThaiTepTin.da_xoa && TaiKhoanDaXoa.Contains(t.nguoi_tai_len_id))
            .Take(soLuong)
            .ToList());

    public Task<bool> DLDeleteChuaGanAsync(Guid id, CancellationToken ct = default) =>
        Store.Find(id) is { trang_thai: not TrangThaiTepTin.da_lien_ket }
            ? DLDeleteAsync(id, ct)
            : Task.FromResult(false);

    public Task DLDeleteNoiDungAsync(Guid id, CancellationToken ct = default)
    {
        if (Store.Find(id) is { } tep)
        {
            tep.trang_thai = TrangThaiTepTin.da_xoa;
            tep.ten_tep_goc = string.Empty;
            tep.blurhash = null;
            Store.TryReplace(tep);
        }

        return Task.CompletedTask;
    }
}
