using GymBase.DLBiz.Contract.DLHoSoNguoiDung;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLHoSoNguoiDung;

/// <summary>Số liệu hoạt động của một tài khoản trên MySQL.</summary>
public sealed class HoatDongTaiKhoanRepository(AppDbContext db) : IHoatDongTaiKhoanRepository
{
    public async Task<HoatDongTaiKhoan> DLGetAsync(Guid taiKhoanId, CancellationToken cancellationToken) => new(
        await db.Set<bai_viet>().CountAsync(b => b.tac_gia_id == taiKhoanId, cancellationToken),
        await db.Set<lo_trinh>().CountAsync(l => l.pt_id == taiKhoanId, cancellationToken),
        await db.Set<lo_trinh_thanh_vien>()
            .CountAsync(t => t.hoc_vien_id == taiKhoanId && t.trang_thai == TrangThaiThanhVien.tham_gia, cancellationToken),
        await db.Set<ket_ban>().CountAsync(
            k => k.trang_thai == TrangThaiKetBan.da_chap_nhan && (k.nguoi_gui_id == taiKhoanId || k.nguoi_nhan_id == taiKhoanId),
            cancellationToken),
        await DemBiBaoCaoAsync(taiKhoanId, cancellationToken),
        await db.Set<thiet_bi>().AsNoTracking()
            .Where(t => t.tai_khoan_id == taiKhoanId)
            .OrderByDescending(t => t.ngay_hoat_dong_cuoi)
            .ToListAsync(cancellationToken));

    /// <summary>Báo cáo nhắm vào tài khoản, bài viết hoặc bình luận của người này.</summary>
    private Task<int> DemBiBaoCaoAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        db.Set<bao_cao_vi_pham>().CountAsync(
            r => (r.loai_doi_tuong == LoaiDoiTuongBaoCao.tai_khoan && r.doi_tuong_id == taiKhoanId)
                || (r.loai_doi_tuong == LoaiDoiTuongBaoCao.bai_viet
                    && db.Set<bai_viet>().Any(b => b.Id == r.doi_tuong_id && b.tac_gia_id == taiKhoanId))
                || (r.loai_doi_tuong == LoaiDoiTuongBaoCao.tuong_tac_bai_viet
                    && db.Set<tuong_tac_bai_viet>().Any(t => t.Id == r.doi_tuong_id && t.tai_khoan_id == taiKhoanId)),
            cancellationToken);
}
