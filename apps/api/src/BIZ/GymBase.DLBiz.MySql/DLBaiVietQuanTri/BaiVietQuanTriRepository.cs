using GymBase.Base.Paging;
using GymBase.DLBiz.Contract.DLBaiVietQuanTri;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLBaiVietQuanTri;

/// <summary>Truy vấn quản trị bài viết, bình luận và nội dung bị báo cáo trên MySQL.</summary>
public sealed class BaiVietQuanTriRepository(AppDbContext db) : IBaiVietQuanTriRepository
{
    public async Task<PagingResult<DongBaiViet>> DLFindBaiVietAsync(
        TrangThaiBaiViet? trangThai, Guid? tacGiaId, PagingRequest trang, CancellationToken cancellationToken)
    {
        var query = db.Set<bai_viet>().AsNoTracking()
            .Where(b => (trangThai == null || b.trang_thai == trangThai) && (tacGiaId == null || b.tac_gia_id == tacGiaId));
        if (trang.search is { Length: > 0 } tuKhoa)
        {
            query = query.Where(b => b.noi_dung != null && b.noi_dung.Contains(tuKhoa));
        }

        var tuongTac = db.Set<tuong_tac_bai_viet>().Where(t => t.ngay_xoa == null);
        var baoCaoMo = db.Set<bao_cao_vi_pham>().Where(r => r.loai_doi_tuong == LoaiDoiTuongBaoCao.bai_viet
            && (r.trang_thai == TrangThaiBaoCao.moi || r.trang_thai == TrangThaiBaoCao.dang_xu_ly));

        var total = await query.CountAsync(cancellationToken);
        var rows = await query
            .OrderByDescending(b => b.ngay_tao)
            .ThenByDescending(b => b.Id)
            .Skip(trang.Skip)
            .Take(trang.page_size)
            .Select(b => new DongBaiViet(
                b,
                tuongTac.Count(t => t.bai_viet_id == b.Id && t.loai_tuong_tac == LoaiTuongTac.thich),
                tuongTac.Count(t => t.bai_viet_id == b.Id && t.loai_tuong_tac == LoaiTuongTac.binh_luan),
                baoCaoMo.Count(r => r.doi_tuong_id == b.Id)))
            .ToListAsync(cancellationToken);
        return new PagingResult<DongBaiViet>(rows, trang.page, trang.page_size, total);
    }

    public async Task<PagingResult<tuong_tac_bai_viet>> DLFindBinhLuanAsync(
        Guid? baiVietId, bool? dangHien, PagingRequest trang, CancellationToken cancellationToken)
    {
        var query = db.Set<tuong_tac_bai_viet>().AsNoTracking()
            .Where(t => t.loai_tuong_tac == LoaiTuongTac.binh_luan
                && (baiVietId == null || t.bai_viet_id == baiVietId)
                && (dangHien == null || (t.ngay_xoa == null) == dangHien));
        if (trang.search is { Length: > 0 } tuKhoa)
        {
            query = query.Where(t => t.noi_dung != null && t.noi_dung.Contains(tuKhoa));
        }

        var total = await query.CountAsync(cancellationToken);
        var rows = await query
            .OrderByDescending(t => t.ngay_tao)
            .ThenByDescending(t => t.Id)
            .Skip(trang.Skip)
            .Take(trang.page_size)
            .ToListAsync(cancellationToken);
        return new PagingResult<tuong_tac_bai_viet>(rows, trang.page, trang.page_size, total);
    }

    public async Task<IReadOnlyList<NoiDungBiBaoCao>> DLFindNoiDungBiBaoCaoAsync(
        LoaiDoiTuongBaoCao loai, IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken)
    {
        if (ids.Count == 0)
        {
            return [];
        }

        return loai switch
        {
            LoaiDoiTuongBaoCao.bai_viet => await DocBaiVietAsync(ids, cancellationToken),
            LoaiDoiTuongBaoCao.tuong_tac_bai_viet => (await db.Set<tuong_tac_bai_viet>().AsNoTracking()
                    .Where(t => ids.Contains(t.Id)).ToListAsync(cancellationToken))
                .Select(t => new NoiDungBiBaoCao(loai, t.Id, t.tai_khoan_id, t.noi_dung, t.ngay_xoa is null, t.bai_viet_id, []))
                .ToList(),
            LoaiDoiTuongBaoCao.tin_nhan => (await db.Set<tin_nhan>().AsNoTracking()
                    .Where(t => ids.Contains(t.Id)).ToListAsync(cancellationToken))
                .Select(t => new NoiDungBiBaoCao(
                    loai, t.Id, t.nguoi_gui_id, t.noi_dung, t.ngay_xoa is null, null, t.tep_tin_id is { } tep ? [tep] : []))
                .ToList(),
            LoaiDoiTuongBaoCao.tep_tin => (await db.Set<tep_tin>().AsNoTracking()
                    .Where(t => ids.Contains(t.Id)).ToListAsync(cancellationToken))
                .Select(t => new NoiDungBiBaoCao(
                    loai, t.Id, t.nguoi_tai_len_id, t.ten_tep_goc, t.trang_thai is not (TrangThaiTepTin.bi_go or TrangThaiTepTin.da_xoa), null, [t.Id]))
                .ToList(),
            _ => (await db.Set<ho_so_nguoi_dung>().AsNoTracking()
                    .Where(h => ids.Contains(h.tai_khoan_id)).ToListAsync(cancellationToken))
                .Select(h => new NoiDungBiBaoCao(loai, h.tai_khoan_id, h.tai_khoan_id, h.gioi_thieu, true, null, []))
                .ToList(),
        };
    }

    public async Task<bool> DLExistsNoiDungCoTheThayAsync(
        LoaiDoiTuongBaoCao loai, Guid id, Guid nguoiXemId, CancellationToken cancellationToken)
    {
        var baiKin = db.Set<bai_viet>()
            .Where(b => b.che_do_hien_thi == CheDoHienThi.rieng_tu || b.trang_thai == TrangThaiBaiViet.nhap);
        return loai switch
        {
            LoaiDoiTuongBaoCao.bai_viet => !await baiKin.AnyAsync(b => b.Id == id, cancellationToken),
            LoaiDoiTuongBaoCao.tuong_tac_bai_viet => !await db.Set<tuong_tac_bai_viet>()
                .AnyAsync(t => t.Id == id && baiKin.Any(b => b.Id == t.bai_viet_id), cancellationToken),
            LoaiDoiTuongBaoCao.tin_nhan => await db.Set<tin_nhan>()
                .AnyAsync(t => t.Id == id && db.Set<thanh_vien_cuoc_tro_chuyen>().Any(tv =>
                    tv.cuoc_tro_chuyen_id == t.cuoc_tro_chuyen_id && tv.tai_khoan_id == nguoiXemId
                    && t.thu_tu > tv.thu_tu_vao), cancellationToken),
            _ => true,
        };
    }

    private async Task<IReadOnlyList<NoiDungBiBaoCao>> DocBaiVietAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken)
    {
        var baiViets = await db.Set<bai_viet>().AsNoTracking().Where(b => ids.Contains(b.Id)).ToListAsync(cancellationToken);
        var teps = await db.Set<tep_tin>().AsNoTracking()
            .Where(t => t.loai_doi_tuong == LoaiDoiTuongTepTin.bai_viet
                && t.doi_tuong_id != null
                && ids.Contains(t.doi_tuong_id.Value)
                && t.trang_thai != TrangThaiTepTin.da_xoa)
            .OrderBy(t => t.thu_tu_hien_thi)
            .Select(t => new { t.Id, BaiVietId = t.doi_tuong_id!.Value })
            .ToListAsync(cancellationToken);
        var tepTheoBai = teps.ToLookup(t => t.BaiVietId, t => t.Id);
        return baiViets
            .Select(b => new NoiDungBiBaoCao(
                LoaiDoiTuongBaoCao.bai_viet, b.Id, b.tac_gia_id, b.noi_dung,
                b.trang_thai == TrangThaiBaiViet.da_dang, b.Id, tepTheoBai[b.Id].ToList()))
            .ToList();
    }
}
