using GymBase.Base;
using GymBase.DLBiz.Contract.DLThongKe;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLThongKe;

/// <summary>Đếm số liệu tổng quan trên MySQL. Mọi truy vấn chỉ trả số đã gộp, không nạp dòng về ứng dụng.</summary>
public sealed class ThongKeRepository(AppDbContext db) : IThongKeRepository
{
    private static readonly TrangThaiXacMinh[] ChoDuyet = [TrangThaiXacMinh.chua_xac_minh, TrangThaiXacMinh.dang_xem_xet];
    private static readonly TrangThaiBaoCao[] BaoCaoMo = [TrangThaiBaoCao.moi, TrangThaiBaoCao.dang_xu_ly];
    private static readonly TrangThaiKhieuNai[] KhieuNaiMo = [TrangThaiKhieuNai.moi, TrangThaiKhieuNai.dang_xem_xet];

    private IQueryable<ho_so_pt> Pts =>
        from pt in db.Set<ho_so_pt>().AsNoTracking()
        join hoSo in db.Set<ho_so_nguoi_dung>().AsNoTracking() on pt.ho_so_id equals hoSo.tai_khoan_id
        where hoSo.loai_nguoi_dung != LoaiNguoiDung.hoc_vien
        select pt;

    public async Task<IReadOnlyDictionary<LoaiNguoiDung, int>> DLCountLoaiNguoiDungAsync(CancellationToken cancellationToken) =>
        await db.Set<ho_so_nguoi_dung>()
            .GroupBy(h => h.loai_nguoi_dung)
            .Select(g => new { g.Key, SoLuong = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.SoLuong, cancellationToken);

    public async Task<IReadOnlyDictionary<TrangThaiXacMinh, int>> DLCountPtAsync(CancellationToken cancellationToken) =>
        await Pts
            .GroupBy(h => h.trang_thai_xac_minh)
            .Select(g => new { g.Key, SoLuong = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.SoLuong, cancellationToken);

    public async Task<IReadOnlyList<SoLieuGoi>> DLCountGoiAsync(
        DateTime bayGio, DateTime sapHetHanTruoc, CancellationToken cancellationToken) =>
        await db.Set<tai_khoan_goi>()
            .Where(t => t.ngay_bat_dau <= bayGio && (t.ngay_ket_thuc == null || t.ngay_ket_thuc > bayGio))
            .GroupBy(t => t.goi_dich_vu_id)
            .Select(g => new SoLieuGoi(
                g.Key,
                g.Select(t => t.tai_khoan_id).Distinct().Count(),
                g.Count(t => t.ngay_ket_thuc != null && t.ngay_ket_thuc < sapHetHanTruoc)))
            .ToListAsync(cancellationToken);

    public async Task<SoLieuLoTrinh> DLCountLoTrinhAsync(DateTime tu, CancellationToken cancellationToken)
    {
        var theoTrangThai = await db.Set<lo_trinh>()
            .GroupBy(l => l.trang_thai)
            .Select(g => new { g.Key, SoLuong = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.SoLuong, cancellationToken);
        var moiTao = await db.Set<lo_trinh>().CountAsync(l => l.ngay_tao >= tu, cancellationToken);
        var hocVien = await db.Set<lo_trinh_thanh_vien>()
            .Where(t => t.trang_thai == TrangThaiThanhVien.tham_gia
                && db.Set<lo_trinh>().Any(l => l.Id == t.lo_trinh_id && l.trang_thai == TrangThaiLoTrinh.dang_hoat_dong))
            .Select(t => t.hoc_vien_id)
            .Distinct()
            .CountAsync(cancellationToken);
        return new SoLieuLoTrinh(theoTrangThai, moiTao, hocVien);
    }

    public async Task<SoLieuNoiDung> DLCountNoiDungAsync(DateTime tu, CancellationToken cancellationToken)
    {
        var baiViets = db.Set<bai_viet>();
        var tuongTacs = db.Set<tuong_tac_bai_viet>().Where(t => t.ngay_xoa == null && t.ngay_tao >= tu);
        return new SoLieuNoiDung(
            await baiViets.CountAsync(cancellationToken),
            await baiViets.CountAsync(b => b.trang_thai == TrangThaiBaiViet.an || b.trang_thai == TrangThaiBaiViet.go_bo, cancellationToken),
            await baiViets.CountAsync(b => b.ngay_tao >= tu, cancellationToken),
            await tuongTacs.CountAsync(t => t.loai_tuong_tac == LoaiTuongTac.binh_luan, cancellationToken),
            await tuongTacs.CountAsync(t => t.loai_tuong_tac == LoaiTuongTac.thich, cancellationToken),
            await db.Set<tin_nhan>().CountAsync(t => t.ngay_gui >= tu, cancellationToken),
            await db.Set<cuoc_goi>().CountAsync(c => c.ngay_tao >= tu, cancellationToken),
            await db.Set<ket_ban>().CountAsync(k => k.trang_thai == TrangThaiKetBan.da_chap_nhan && k.ngay_phan_hoi >= tu, cancellationToken));
    }

    public async Task<SoLieuViecCho> DLCountViecChoAsync(CancellationToken cancellationToken)
    {
        var baoCaos = db.Set<bao_cao_vi_pham>().Where(b => BaoCaoMo.Contains(b.trang_thai));
        return new SoLieuViecCho(
            await Pts.CountAsync(p => ChoDuyet.Contains(p.trang_thai_xac_minh), cancellationToken),
            await db.Set<tep_tin>().CountAsync(
                t => t.trang_thai_kiem_duyet == TrangThaiKiemDuyet.can_xem_xet
                    && t.trang_thai != TrangThaiTepTin.cho_tai_len && t.trang_thai != TrangThaiTepTin.da_xoa,
                cancellationToken),
            await baoCaos.CountAsync(cancellationToken),
            await baoCaos.CountAsync(b => b.muc_do_nghiem_trong, cancellationToken),
            await db.Set<khieu_nai_kiem_duyet>().CountAsync(k => KhieuNaiMo.Contains(k.trang_thai), cancellationToken));
    }

    public async Task<IReadOnlyList<ViecCanXuLy>> DLGetViecCanXuLyAsync(int soLuong, CancellationToken cancellationToken)
    {
        var pts = await Pts.Where(p => ChoDuyet.Contains(p.trang_thai_xac_minh))
            .OrderBy(p => p.ngay_chinh_sua ?? p.ngay_tao)
            .Take(soLuong)
            .Select(p => new ViecCanXuLy("pt", p.ho_so_id, p.ho_so_id, null, false, p.ngay_chinh_sua ?? p.ngay_tao))
            .ToListAsync(cancellationToken);
        var baoCaos = await db.Set<bao_cao_vi_pham>().Where(b => BaoCaoMo.Contains(b.trang_thai))
            .OrderByDescending(b => b.muc_do_nghiem_trong)
            .ThenBy(b => b.ngay_tao)
            .Take(soLuong)
            .Select(b => new { b.Id, b.nguoi_bao_cao_id, b.ly_do, b.muc_do_nghiem_trong, b.ngay_tao })
            .ToListAsync(cancellationToken);
        var khieuNais = await db.Set<khieu_nai_kiem_duyet>().Where(k => KhieuNaiMo.Contains(k.trang_thai))
            .OrderBy(k => k.ngay_tao)
            .Take(soLuong)
            .Select(k => new ViecCanXuLy("khieu_nai", k.tep_tin_id, k.nguoi_khieu_nai_id, null, false, k.ngay_tao))
            .ToListAsync(cancellationToken);

        return pts
            .Concat(khieuNais)
            .Concat(baoCaos.Select(b => new ViecCanXuLy(
                "bao_cao", b.Id, b.nguoi_bao_cao_id, b.ly_do.ToString(), b.muc_do_nghiem_trong, b.ngay_tao)))
            .OrderByDescending(v => v.NghiemTrong)
            .ThenBy(v => v.TuLuc)
            .Take(soLuong)
            .ToList();
    }

    public async Task<IReadOnlyDictionary<DateOnly, int>> DLCountBaiVietTheoNgayAsync(DateTime tu, CancellationToken cancellationToken)
    {
        var rows = await db.Set<bai_viet>()
            .Where(b => b.ngay_tao >= tu)
            .GroupBy(b => b.ngay_tao.AddHours(GioVietNam.LechGio).Date)
            .Select(g => new { Ngay = g.Key, SoLuong = g.Count() })
            .ToListAsync(cancellationToken);
        return rows.ToDictionary(r => DateOnly.FromDateTime(r.Ngay), r => r.SoLuong);
    }

    public async Task<IReadOnlyDictionary<DateOnly, int>> DLCountCheckInTheoNgayAsync(DateOnly tu, CancellationToken cancellationToken) =>
        await db.Set<nhat_ky_hoat_dong>()
            .Where(n => n.ngay_hoat_dong >= tu)
            .GroupBy(n => n.ngay_hoat_dong)
            .Select(g => new { g.Key, SoLuong = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.SoLuong, cancellationToken);

    public async Task<IReadOnlyDictionary<Guid, int>> DLCountMucTieuAsync(int soLuong, CancellationToken cancellationToken)
    {
        var rows = await db.Set<ho_so_nguoi_dung>()
            .Where(h => h.loai_nguoi_dung != LoaiNguoiDung.pt && h.muc_tieu_tap_luyen_id != null)
            .GroupBy(h => h.muc_tieu_tap_luyen_id!.Value)
            .Select(g => new { g.Key, SoLuong = g.Count() })
            .OrderByDescending(x => x.SoLuong)
            .Take(soLuong)
            .ToListAsync(cancellationToken);
        return rows.ToDictionary(x => x.Key, x => x.SoLuong);
    }

    public async Task<IReadOnlyDictionary<NenTang, int>> DLCountThietBiAsync(CancellationToken cancellationToken) =>
        await db.Set<thiet_bi>()
            .Where(t => t.dang_hoat_dong)
            .GroupBy(t => t.nen_tang)
            .Select(g => new { g.Key, SoLuong = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.SoLuong, cancellationToken);
}
