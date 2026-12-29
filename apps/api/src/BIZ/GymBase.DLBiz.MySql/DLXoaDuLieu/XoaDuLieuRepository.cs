using GymBase.DLBiz.Contract.DLXoaDuLieu;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLXoaDuLieu;

public sealed class XoaDuLieuRepository(AppDbContext db) : IXoaDuLieuRepository
{
    public async Task<IReadOnlyList<lo_trinh>> DLFindLoTrinhQuanLyAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        await db.Set<lo_trinh>()
            .AsNoTracking()
            .Where(l => l.trang_thai == TrangThaiLoTrinh.dang_hoat_dong
                && (l.nguoi_tao_id == taiKhoanId || l.pt_id == taiKhoanId))
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<lo_trinh>> DLDeleteThanhVienDangThamGiaAsync(
        Guid taiKhoanId, DateTime now, CancellationToken cancellationToken)
    {
        var cuaToi = db.Set<lo_trinh_thanh_vien>().Where(t => t.hoc_vien_id == taiKhoanId
            && (t.trang_thai == TrangThaiThanhVien.tham_gia || t.trang_thai == TrangThaiThanhVien.cho_chap_nhan));
        var loTrinhIds = await cuaToi.Select(t => t.lo_trinh_id).Distinct().ToListAsync(cancellationToken);

        await db.Set<lo_trinh_thanh_vien>()
            .Where(t => t.hoc_vien_id == taiKhoanId && t.trang_thai == TrangThaiThanhVien.cho_chap_nhan)
            .ExecuteUpdateAsync(
                s => s.SetProperty(t => t.trang_thai, TrangThaiThanhVien.da_huy).SetProperty(t => t.ngay_chinh_sua, now),
                cancellationToken);
        await db.Set<lo_trinh_thanh_vien>()
            .Where(t => t.hoc_vien_id == taiKhoanId && t.trang_thai == TrangThaiThanhVien.tham_gia)
            .ExecuteUpdateAsync(
                s => s.SetProperty(t => t.trang_thai, TrangThaiThanhVien.cham_dut)
                    .SetProperty(t => t.ngay_ket_thuc, now)
                    .SetProperty(t => t.ngay_chinh_sua, now),
                cancellationToken);

        return await db.Set<lo_trinh>()
            .AsNoTracking()
            .Where(l => loTrinhIds.Contains(l.Id) && l.trang_thai == TrangThaiLoTrinh.dang_hoat_dong)
            .ToListAsync(cancellationToken);
    }

    public async Task DLDeleteDuLieuAsync(
        Guid taiKhoanId, string tenThayThe, DateTime now, CancellationToken cancellationToken)
    {
        var id = taiKhoanId;
        var ct = cancellationToken;

        // Bài viết của người này kèm mọi tương tác và lượt lưu trên đó. Gỡ liên kết trả lời trước vì khóa ngoại RESTRICT.
        var baiVietIds = db.Set<bai_viet>().Where(b => b.tac_gia_id == id).Select(b => b.Id);
        await db.Set<bai_viet_luu>().Where(l => l.tai_khoan_id == id || baiVietIds.Contains(l.bai_viet_id)).ExecuteDeleteAsync(ct);
        await db.Set<tuong_tac_bai_viet>()
            .Where(t => baiVietIds.Contains(t.bai_viet_id) && t.tuong_tac_cha_id != null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.tuong_tac_cha_id, (Guid?)null), ct);
        await db.Set<tuong_tac_bai_viet>().Where(t => baiVietIds.Contains(t.bai_viet_id)).ExecuteDeleteAsync(ct);
        await db.Set<bai_viet>().Where(b => b.tac_gia_id == id).ExecuteDeleteAsync(ct);

        // Trên bài người khác: bỏ lượt thích; bình luận giữ chỗ để câu trả lời không mồ côi nhưng xóa nội dung.
        await db.Set<tuong_tac_bai_viet>()
            .Where(t => t.tai_khoan_id == id && t.loai_tuong_tac == LoaiTuongTac.thich)
            .ExecuteDeleteAsync(ct);
        await db.Set<tuong_tac_bai_viet>()
            .Where(t => t.tai_khoan_id == id)
            .ExecuteUpdateAsync(
                s => s.SetProperty(t => t.noi_dung, string.Empty).SetProperty(t => t.ngay_xoa, now), ct);

        await db.Set<ket_ban>().Where(k => k.nguoi_gui_id == id || k.nguoi_nhan_id == id).ExecuteDeleteAsync(ct);
        await db.Set<theo_doi>().Where(t => t.nguoi_theo_doi_id == id || t.nguoi_duoc_theo_doi_id == id).ExecuteDeleteAsync(ct);
        await db.Set<chan_tai_khoan>().Where(c => c.nguoi_chan_id == id || c.nguoi_bi_chan_id == id).ExecuteDeleteAsync(ct);

        // Dữ liệu thể hình và dinh dưỡng.
        await db.Set<chi_so_co_the>().Where(c => c.hoc_vien_id == id).ExecuteDeleteAsync(ct);
        await db.Set<nhat_ky_hoat_dong>().Where(n => n.hoc_vien_id == id).ExecuteDeleteAsync(ct);
        await db.Set<lo_trinh_nhap>().Where(n => n.nguoi_tao_id == id).ExecuteDeleteAsync(ct);
        await db.Set<lo_trinh_thanh_vien>()
            .Where(t => t.hoc_vien_id == id)
            .ExecuteUpdateAsync(
                s => s.SetProperty(t => t.loi_nhan, (string?)null)
                    .SetProperty(t => t.gia_tri_bat_dau, (decimal?)null)
                    .SetProperty(t => t.gia_tri_muc_tieu, (decimal?)null),
                ct);

        // Hồ sơ: xóa phần PT và chứng chỉ, phần chung giữ một dòng ẩn danh để tin nhắn cũ còn tên hiển thị.
        await db.Set<chung_chi_pt>().Where(c => c.ho_so_id == id).ExecuteDeleteAsync(ct);
        await db.Set<ho_so_pt>().Where(p => p.ho_so_id == id).ExecuteDeleteAsync(ct);
        var soHoSo = await db.Set<ho_so_nguoi_dung>()
            .Where(h => h.tai_khoan_id == id)
            .ExecuteUpdateAsync(
                s => s.SetProperty(h => h.ten_hien_thi, tenThayThe)
                    .SetProperty(h => h.loai_nguoi_dung, LoaiNguoiDung.hoc_vien)
                    .SetProperty(h => h.gioi_thieu, (string?)null)
                    .SetProperty(h => h.ngay_sinh, (DateOnly?)null)
                    .SetProperty(h => h.gioi_tinh, (GioiTinh?)null)
                    .SetProperty(h => h.anh_dai_dien_tep_tin_id, (Guid?)null)
                    .SetProperty(h => h.anh_dai_dien_cho_duyet_tep_tin_id, (Guid?)null)
                    .SetProperty(h => h.anh_bia_tep_tin_id, (Guid?)null)
                    .SetProperty(h => h.ten_nguoi_dung, (string?)null)
                    .SetProperty(h => h.muc_tieu_tap_luyen_id, (Guid?)null)
                    .SetProperty(h => h.trinh_do_tap_id, (Guid?)null)
                    .SetProperty(h => h.khu_vuc_hoat_dong_id, (Guid?)null)
                    .SetProperty(h => h.lien_ket, (string?)null)
                    .SetProperty(h => h.cong_khai_chi_so, false)
                    .SetProperty(h => h.che_do_hien_thi, CheDoHienThi.rieng_tu)
                    .SetProperty(h => h.cho_phep_ket_ban, false)
                    .SetProperty(h => h.cho_phep_theo_doi, false)
                    .SetProperty(h => h.nguoi_tao, (string?)null)
                    .SetProperty(h => h.nguoi_chinh_sua, (string?)null)
                    .SetProperty(h => h.ngay_xoa, now)
                    .SetProperty(h => h.ngay_chinh_sua, now),
                ct);
        // Chưa từng tạo hồ sơ thì thêm một dòng ẩn danh, để mọi nơi trong nghiệp vụ nhận ra tài khoản đã xóa.
        if (soHoSo == 0)
        {
            db.Set<ho_so_nguoi_dung>().Add(new ho_so_nguoi_dung
            {
                tai_khoan_id = id,
                ten_hien_thi = tenThayThe,
                loai_nguoi_dung = LoaiNguoiDung.hoc_vien,
                che_do_hien_thi = CheDoHienThi.rieng_tu,
                cho_phep_ket_ban = false,
                cho_phep_theo_doi = false,
                ngay_xoa = now,
                ngay_tao = now,
            });
            await db.SaveChangesAsync(ct);
        }

        // Thông báo và thiết bị: giữ dòng thiết bị vì cuộc gọi cũ trỏ tới, chỉ bỏ token push.
        await db.Set<thong_bao>().Where(t => t.tai_khoan_id == id).ExecuteDeleteAsync(ct);
        await db.Set<cai_dat_thong_bao>().Where(c => c.tai_khoan_id == id).ExecuteDeleteAsync(ct);
        await db.Set<thiet_bi>()
            .Where(t => t.tai_khoan_id == id)
            .ExecuteUpdateAsync(
                s => s.SetProperty(t => t.push_token, (string?)null).SetProperty(t => t.dang_hoat_dong, false), ct);
        await db.Set<tai_khoan_goi>().Where(t => t.tai_khoan_id == id).ExecuteDeleteAsync(ct);
    }
}
