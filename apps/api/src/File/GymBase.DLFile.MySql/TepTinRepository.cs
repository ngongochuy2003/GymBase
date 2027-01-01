using System.Linq.Expressions;
using GymBase.Base.Paging;
using GymBase.DLFile.Contract;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLFile.MySql;

public sealed class TepTinRepository(AppDbContext db) : BaseRepository<tep_tin>(db), ITepTinRepository
{
    protected override IReadOnlyList<Expression<Func<tep_tin, string?>>> SearchColumns { get; } =
        [e => e.ten_tep_goc, e => e.s3_key, e => e.muc_dich];

    protected override QueryColumns<tep_tin> AllowedColumns => TepTinQueryColumns.Allowed;

    public async Task<IReadOnlyList<tep_tin>> DLFindPendingProcessingAsync(DateTime nhanTruoc, int soLuong, CancellationToken ct = default) =>
        await Set
            .AsNoTracking()
            .Where(t => t.trang_thai_xu_ly == TrangThaiXuLyTepTin.cho_xu_ly
                        || (t.trang_thai_xu_ly == TrangThaiXuLyTepTin.dang_xu_ly && t.ngay_bat_dau_xu_ly < nhanTruoc)
                        // Làm bù ảnh xem trước cho ảnh, video có từ trước khi có tính năng này.
                        || (!t.co_anh_xem_truoc
                            && (t.trang_thai == TrangThaiTepTin.da_tai_len || t.trang_thai == TrangThaiTepTin.da_lien_ket)
                            && (t.trang_thai_xu_ly == TrangThaiXuLyTepTin.khong_can || t.trang_thai_xu_ly == TrangThaiXuLyTepTin.xong)
                            && (t.loai_mime == "image/jpeg" || t.loai_mime == "image/png" || t.loai_mime == "image/webp"
                                || t.loai_mime == "video/mp4" || t.loai_mime == "video/quicktime")))
            .OrderBy(t => t.ngay_tao)
            .Take(soLuong)
            .ToListAsync(ct);

    public async Task<bool> DLTryClaimProcessingAsync(tep_tin daThay, DateTime now, CancellationToken ct = default)
    {
        var id = daThay.Id;
        var trangThai = daThay.trang_thai_xu_ly;
        var mocNhan = daThay.ngay_bat_dau_xu_ly;
        var capNhat = await Set
            .Where(t => t.Id == id && t.trang_thai_xu_ly == trangThai && t.ngay_bat_dau_xu_ly == mocNhan)
            .ExecuteUpdateAsync(
                s => s.SetProperty(t => t.trang_thai_xu_ly, TrangThaiXuLyTepTin.dang_xu_ly).SetProperty(t => t.ngay_bat_dau_xu_ly, now),
                ct);
        return capNhat == 1;
    }

    public async Task<IReadOnlyList<tep_tin>> DLFindStaleAsync(
        DateTime choTaiLenTruoc, DateTime daTaiLenTruoc, int soLuong, CancellationToken ct = default) =>
        await Set
            .AsNoTracking()
            .Where(t => ((t.trang_thai == TrangThaiTepTin.cho_tai_len || t.trang_thai == TrangThaiTepTin.loi) && t.ngay_tao < choTaiLenTruoc)
                        || (t.trang_thai == TrangThaiTepTin.da_tai_len && (t.ngay_xac_nhan ?? t.ngay_tao) < daTaiLenTruoc))
            .OrderBy(t => t.ngay_tao)
            .Take(soLuong)
            .ToListAsync(ct);

    public async Task<IReadOnlyList<tep_tin>> DLFindCuaTaiKhoanDaXoaAsync(int soLuong, CancellationToken ct = default) =>
        await Set
            .AsNoTracking()
            .Where(t => t.trang_thai != TrangThaiTepTin.da_xoa
                && Db.Set<ho_so_nguoi_dung>().Any(h => h.tai_khoan_id == t.nguoi_tai_len_id && h.ngay_xoa != null))
            .OrderBy(t => t.ngay_tao)
            .Take(soLuong)
            .ToListAsync(ct);

    public Task<bool> DLDeleteChuaGanAsync(Guid id, CancellationToken ct = default) =>
        Db.ChayTrongGiaoDichAsync(
            async token =>
            {
                var chuaGan = Set.Where(t => t.Id == id && t.trang_thai != TrangThaiTepTin.da_lien_ket);
                await Db.Set<ket_qua_kiem_duyet>()
                    .Where(k => chuaGan.Any(t => t.Id == k.tep_tin_id))
                    .ExecuteDeleteAsync(token);
                await Db.Set<kiem_duyet_job>()
                    .Where(j => chuaGan.Any(t => t.Id == j.tep_tin_id))
                    .ExecuteDeleteAsync(token);
                return await chuaGan.ExecuteDeleteAsync(token) > 0;
            },
            ct);

    public Task DLDeleteNoiDungAsync(Guid id, CancellationToken ct = default) =>
        Set.Where(t => t.Id == id)
            .ExecuteUpdateAsync(
                s => s.SetProperty(t => t.trang_thai, TrangThaiTepTin.da_xoa)
                    .SetProperty(t => t.ten_tep_goc, string.Empty)
                    .SetProperty(t => t.blurhash, (string?)null),
                ct);

    public async Task<IReadOnlyList<tep_tin>> DLFindByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken ct = default) =>
        ids.Count == 0 ? [] : await Set.AsNoTracking().Where(t => ids.Contains(t.Id)).ToListAsync(ct);

    public async Task<IReadOnlyList<tep_tin>> DLFindByUploaderSinceAsync(
        Guid nguoiTaiLenId, DateTime tuNgayUtc, CancellationToken ct = default) =>
        await Set
            .AsNoTracking()
            .Where(t => t.nguoi_tai_len_id == nguoiTaiLenId && t.ngay_tao >= tuNgayUtc)
            .ToListAsync(ct);

    public async Task<IReadOnlyList<tep_tin>> DLFindLinkedAsync(
        LoaiDoiTuongTepTin loaiDoiTuong, Guid doiTuongId, string mucDich, CancellationToken ct = default) =>
        await Set
            .Where(t => t.loai_doi_tuong == loaiDoiTuong && t.doi_tuong_id == doiTuongId && t.muc_dich == mucDich
                && t.trang_thai == TrangThaiTepTin.da_lien_ket)
            .OrderByDescending(t => t.ngay_tao)
            .ToListAsync(ct);

    public async Task<IReadOnlyList<tep_tin>> DLFindByObjectAsync(
        LoaiDoiTuongTepTin loaiDoiTuong, Guid doiTuongId, CancellationToken ct = default) =>
        await Set
            .AsNoTracking()
            .Where(t => t.loai_doi_tuong == loaiDoiTuong && t.doi_tuong_id == doiTuongId
                && t.trang_thai == TrangThaiTepTin.da_lien_ket)
            .ToListAsync(ct);

    public async Task<IReadOnlyList<tep_tin>> DLFindByModerationStatusesAsync(
        IReadOnlyCollection<TrangThaiKiemDuyet> trangThais,
        string? loaiMedia,
        CheDoTruyCap? cheDoTruyCap,
        int toiDa,
        CancellationToken ct = default)
    {
        var query = Set.AsNoTracking()
            .Where(t => trangThais.Contains(t.trang_thai_kiem_duyet)
                        && t.trang_thai != TrangThaiTepTin.cho_tai_len
                        && t.trang_thai != TrangThaiTepTin.da_xoa);

        if (string.Equals(loaiMedia, "anh", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(t => t.loai_mime.StartsWith("image/"));
        }
        else if (string.Equals(loaiMedia, "video", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(t => t.loai_mime.StartsWith("video/"));
        }

        if (cheDoTruyCap.HasValue)
        {
            query = query.Where(t => t.che_do_truy_cap == cheDoTruyCap.Value);
        }

        return await query
            .OrderBy(t => t.ngay_tao)
            .Take(Math.Clamp(toiDa, 1, 500))
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyDictionary<TrangThaiKiemDuyet, int>> DLCountByModerationStatusAsync(CancellationToken ct = default)
    {
        var nhom = await Set.AsNoTracking()
            .Where(t => t.trang_thai != TrangThaiTepTin.cho_tai_len && t.trang_thai != TrangThaiTepTin.da_xoa)
            .GroupBy(t => t.trang_thai_kiem_duyet)
            .Select(g => new { TrangThai = g.Key, SoLuong = g.Count() })
            .ToListAsync(ct);

        return nhom.ToDictionary(x => x.TrangThai, x => x.SoLuong);
    }
}
