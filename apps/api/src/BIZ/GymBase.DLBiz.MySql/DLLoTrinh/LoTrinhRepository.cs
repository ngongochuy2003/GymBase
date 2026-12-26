using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLLoTrinh;

/// <summary>Truy vấn và ghi các bảng lộ trình trên MySQL.</summary>
public sealed class LoTrinhRepository(AppDbContext db) : ILoTrinhRepository
{
    public Task DLInsertAsync(
        lo_trinh loTrinh,
        IReadOnlyCollection<lich_nhiem_vu> cacDong,
        IReadOnlyCollection<lo_trinh_thanh_vien> thanhVien,
        CancellationToken cancellationToken)
    {
        // EnableRetryOnFailure: transaction phải nằm trong execution strategy (xem HoSoNguoiDungRepository).
        var strategy = db.Database.CreateExecutionStrategy();
        return strategy.ExecuteAsync(async () =>
        {
            db.ChangeTracker.Clear();
            await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);

            db.Add(loTrinh);
            db.AddRange(cacDong);
            db.AddRange(thanhVien);
            db.RemoveRange(await db.Set<lo_trinh_nhap>()
                .Where(n => n.nguoi_tao_id == loTrinh.nguoi_tao_id)
                .ToListAsync(cancellationToken));

            await db.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        });
    }

    public Task DLInsertThanhVienAsync(lo_trinh_thanh_vien thanhVien, bool thanhNhom, CancellationToken cancellationToken)
    {
        var strategy = db.Database.CreateExecutionStrategy();
        return strategy.ExecuteAsync(async () =>
        {
            db.ChangeTracker.Clear();
            await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);

            db.Add(thanhVien);
            await db.SaveChangesAsync(cancellationToken);
            if (thanhNhom)
            {
                await db.Set<lo_trinh>()
                    .Where(l => l.Id == thanhVien.lo_trinh_id)
                    .ExecuteUpdateAsync(u => u.SetProperty(l => l.loai_lo_trinh, LoaiLoTrinh.nhom), cancellationToken);
            }

            await transaction.CommitAsync(cancellationToken);
        });
    }

    public Task<lo_trinh?> DLGetByIdAsync(Guid id, CancellationToken cancellationToken) =>
        db.Set<lo_trinh>().FirstOrDefaultAsync(l => l.Id == id, cancellationToken);

    public async Task<IReadOnlyList<lo_trinh>> DLFindByIdsAsync(
        IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken) =>
        await db.Set<lo_trinh>().Where(l => ids.Contains(l.Id)).ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<lo_trinh_thanh_vien>> DLFindThanhVienByHocVienAsync(
        Guid hocVienId, CancellationToken cancellationToken) =>
        await db.Set<lo_trinh_thanh_vien>()
            .Where(t => t.hoc_vien_id == hocVienId)
            .OrderBy(t => t.ngay_moi)
            .ThenBy(t => t.Id)
            .ToListAsync(cancellationToken);

    public async Task<bool> DLUpdatePhanHoiAsync(lo_trinh_thanh_vien thanhVien, CancellationToken cancellationToken) =>
        await db.Set<lo_trinh_thanh_vien>()
            .Where(t => t.Id == thanhVien.Id && t.trang_thai == TrangThaiThanhVien.cho_chap_nhan)
            .ExecuteUpdateAsync(
                update => update
                    .SetProperty(t => t.trang_thai, thanhVien.trang_thai)
                    .SetProperty(t => t.ngay_phan_hoi, thanhVien.ngay_phan_hoi)
                    .SetProperty(t => t.ngay_bat_dau, thanhVien.ngay_bat_dau)
                    .SetProperty(t => t.ngay_chinh_sua, thanhVien.ngay_chinh_sua)
                    .SetProperty(t => t.nguoi_chinh_sua, thanhVien.nguoi_chinh_sua),
                cancellationToken) > 0;

    public Task<IReadOnlyList<lo_trinh_thanh_vien>?> DLUpdateDongAsync(lo_trinh loTrinh, CancellationToken cancellationToken)
    {
        // EnableRetryOnFailure: transaction phải nằm trong execution strategy (xem HoSoNguoiDungRepository).
        var strategy = db.Database.CreateExecutionStrategy();
        return strategy.ExecuteAsync<IReadOnlyList<lo_trinh_thanh_vien>?>(async () =>
        {
            db.ChangeTracker.Clear();
            await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);

            var daDong = await db.Set<lo_trinh>()
                .Where(l => l.Id == loTrinh.Id && l.trang_thai == TrangThaiLoTrinh.dang_hoat_dong)
                .ExecuteUpdateAsync(
                    update => update
                        .SetProperty(l => l.trang_thai, loTrinh.trang_thai)
                        .SetProperty(l => l.ly_do_dong, loTrinh.ly_do_dong)
                        .SetProperty(l => l.nguoi_dong_id, loTrinh.nguoi_dong_id)
                        .SetProperty(l => l.ngay_dong, loTrinh.ngay_dong)
                        .SetProperty(l => l.ngay_chinh_sua, loTrinh.ngay_chinh_sua)
                        .SetProperty(l => l.nguoi_chinh_sua, loTrinh.nguoi_chinh_sua),
                    cancellationToken) > 0;
            if (!daDong)
            {
                return null;
            }

            // Hủy lời mời trước: ai chấp nhận chen vào giữa hai lệnh thì lệnh sau vẫn chuyển họ sang đã kết thúc.
            var loiMoiIds = await db.Set<lo_trinh_thanh_vien>()
                .Where(t => t.lo_trinh_id == loTrinh.Id && t.trang_thai == TrangThaiThanhVien.cho_chap_nhan)
                .Select(t => t.Id)
                .ToListAsync(cancellationToken);
            await db.Set<lo_trinh_thanh_vien>()
                .Where(t => t.lo_trinh_id == loTrinh.Id && t.trang_thai == TrangThaiThanhVien.cho_chap_nhan)
                .ExecuteUpdateAsync(
                    update => update
                        .SetProperty(t => t.trang_thai, TrangThaiThanhVien.da_huy)
                        .SetProperty(t => t.ngay_chinh_sua, loTrinh.ngay_chinh_sua)
                        .SetProperty(t => t.nguoi_chinh_sua, loTrinh.nguoi_chinh_sua),
                    cancellationToken);
            await db.Set<lo_trinh_thanh_vien>()
                .Where(t => t.lo_trinh_id == loTrinh.Id && t.trang_thai == TrangThaiThanhVien.tham_gia)
                .ExecuteUpdateAsync(
                    update => update
                        .SetProperty(t => t.trang_thai, TrangThaiThanhVien.da_ket_thuc)
                        .SetProperty(t => t.ngay_ket_thuc, loTrinh.ngay_dong)
                        .SetProperty(t => t.ngay_chinh_sua, loTrinh.ngay_chinh_sua)
                        .SetProperty(t => t.nguoi_chinh_sua, loTrinh.nguoi_chinh_sua),
                    cancellationToken);
            var daKetThuc = await db.Set<lo_trinh_thanh_vien>()
                .AsNoTracking()
                .Where(t => t.lo_trinh_id == loTrinh.Id
                    && (t.trang_thai == TrangThaiThanhVien.da_ket_thuc
                        || (t.trang_thai == TrangThaiThanhVien.da_huy && loiMoiIds.Contains(t.Id))))
                .OrderBy(t => t.ngay_moi)
                .ThenBy(t => t.Id)
                .ToListAsync(cancellationToken);

            await transaction.CommitAsync(cancellationToken);
            return daKetThuc;
        });
    }

    public Task<bool> DLUpdateKeHoachAsync(
        lo_trinh loTrinh,
        int phienBanCu,
        IReadOnlyCollection<Guid> dongDongIds,
        DateOnly hieuLucDen,
        IReadOnlyCollection<lich_nhiem_vu> dongMoi,
        CancellationToken cancellationToken)
    {
        // EnableRetryOnFailure: transaction phải nằm trong execution strategy (xem HoSoNguoiDungRepository).
        var strategy = db.Database.CreateExecutionStrategy();
        return strategy.ExecuteAsync(async () =>
        {
            db.ChangeTracker.Clear();
            await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);

            // Ghi lộ trình trước: khóa dòng này nên đóng lộ trình hay lần sửa khác phải đợi.
            var daGhi = await db.Set<lo_trinh>()
                .Where(l => l.Id == loTrinh.Id && l.trang_thai == TrangThaiLoTrinh.dang_hoat_dong && l.phien_ban == phienBanCu)
                .ExecuteUpdateAsync(
                    update => update
                        .SetProperty(l => l.ten_lo_trinh, loTrinh.ten_lo_trinh)
                        .SetProperty(l => l.mo_ta, loTrinh.mo_ta)
                        .SetProperty(l => l.muc_tieu_id, loTrinh.muc_tieu_id)
                        .SetProperty(l => l.anh_bia_tep_tin_id, loTrinh.anh_bia_tep_tin_id)
                        .SetProperty(l => l.phien_ban, loTrinh.phien_ban)
                        .SetProperty(l => l.ngay_chinh_sua, loTrinh.ngay_chinh_sua)
                        .SetProperty(l => l.nguoi_chinh_sua, loTrinh.nguoi_chinh_sua),
                    cancellationToken) > 0;
            if (!daGhi)
            {
                return false;
            }

            await db.Set<lich_nhiem_vu>()
                .Where(d => dongDongIds.Contains(d.Id))
                .ExecuteUpdateAsync(
                    update => update
                        .SetProperty(d => d.hieu_luc_den, hieuLucDen)
                        .SetProperty(d => d.trang_thai, TrangThaiNhiemVu.ngung)
                        .SetProperty(d => d.ngay_chinh_sua, loTrinh.ngay_chinh_sua)
                        .SetProperty(d => d.nguoi_chinh_sua, loTrinh.nguoi_chinh_sua),
                    cancellationToken);

            db.AddRange(dongMoi);
            await db.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return true;
        });
    }

    public async Task<IReadOnlyList<lo_trinh>> DLFindDangHoatDongAsync(CancellationToken cancellationToken) =>
        await db.Set<lo_trinh>()
            .Where(l => l.trang_thai == TrangThaiLoTrinh.dang_hoat_dong)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<lo_trinh>> DLFindDangHoatDongKetThucTruocAsync(
        DateOnly ngay, CancellationToken cancellationToken) =>
        await db.Set<lo_trinh>()
            .Where(l => l.trang_thai == TrangThaiLoTrinh.dang_hoat_dong && l.ngay_ket_thuc < ngay)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<lo_trinh>> DLFindByNguoiTaoAsync(
        Guid nguoiTaoId, TrangThaiLoTrinh? trangThai, DateOnly? tuNgay, DateOnly? denNgay, CancellationToken cancellationToken)
    {
        var query = db.Set<lo_trinh>().Where(l => l.nguoi_tao_id == nguoiTaoId);
        if (trangThai is { } loc)
        {
            query = query.Where(l => l.trang_thai == loc);
        }

        if (tuNgay is { } tu)
        {
            query = query.Where(l => l.ngay_ket_thuc == null || l.ngay_ket_thuc >= tu);
        }

        if (denNgay is { } den)
        {
            query = query.Where(l => l.ngay_bat_dau <= den);
        }

        return await query.OrderByDescending(l => l.ngay_tao).ThenByDescending(l => l.Id).ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<lo_trinh>> DLFindByPtAsync(
        Guid ptId, DateOnly? tuNgay, DateOnly? denNgay, CancellationToken cancellationToken)
    {
        var query = db.Set<lo_trinh>().Where(l => l.pt_id == ptId && l.nguoi_tao_id == ptId);
        if (tuNgay is { } tu)
        {
            query = query.Where(l => l.ngay_ket_thuc == null || l.ngay_ket_thuc >= tu);
        }

        if (denNgay is { } den)
        {
            query = query.Where(l => l.ngay_bat_dau <= den);
        }

        return await query.OrderByDescending(l => l.ngay_tao).ThenByDescending(l => l.Id).ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<lo_trinh_thanh_vien>> DLFindThanhVienAsync(
        IReadOnlyCollection<Guid> loTrinhIds, CancellationToken cancellationToken) =>
        await db.Set<lo_trinh_thanh_vien>()
            .Where(t => loTrinhIds.Contains(t.lo_trinh_id))
            .OrderBy(t => t.ngay_moi)
            .ThenBy(t => t.Id)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<lich_nhiem_vu>> DLFindLichAsync(
        IReadOnlyCollection<Guid> loTrinhIds, CancellationToken cancellationToken) =>
        await db.Set<lich_nhiem_vu>().Where(d => loTrinhIds.Contains(d.lo_trinh_id)).ToListAsync(cancellationToken);

    public async Task<IReadOnlyDictionary<Guid, int>> DLCountCheckInChoDuyetAsync(
        IReadOnlyCollection<Guid> thanhVienIds, CancellationToken cancellationToken) =>
        await db.Set<nhat_ky_hoat_dong>()
            .Where(n => n.trang_thai == TrangThaiNhatKy.cho_kiem_tra
                && n.lo_trinh_thanh_vien_id != null
                && thanhVienIds.Contains(n.lo_trinh_thanh_vien_id.Value))
            .GroupBy(n => n.lo_trinh_thanh_vien_id!.Value)
            .Select(g => new { g.Key, So = g.Count() })
            .ToDictionaryAsync(g => g.Key, g => g.So, cancellationToken);

    public Task<int> DLCountPtDangHoatDongAsync(Guid ptId, CancellationToken cancellationToken) =>
        db.Set<lo_trinh>().CountAsync(l => l.pt_id == ptId && l.trang_thai == TrangThaiLoTrinh.dang_hoat_dong, cancellationToken);

    public Task<int> DLCountTuTaoAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        db.Set<lo_trinh>().CountAsync(l => l.nguoi_tao_id == taiKhoanId && l.pt_id == null, cancellationToken);
}
