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

    public Task<lo_trinh?> DLGetByIdAsync(Guid id, CancellationToken cancellationToken) =>
        db.Set<lo_trinh>().FirstOrDefaultAsync(l => l.Id == id, cancellationToken);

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
