using GymBase.DLBiz.Contract.DLGoiDichVu;
using GymBase.Entities.Biz;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLGoiDichVu;

/// <summary>Truy vấn gói dịch vụ trên MySQL.</summary>
public sealed class GoiDichVuRepository(AppDbContext db) : IGoiDichVuRepository
{
    public Task<goi_dich_vu?> DLFindDangDungAsync(Guid taiKhoanId, DateTime bayGio, CancellationToken cancellationToken) =>
        db.Set<tai_khoan_goi>()
            .Where(t => t.tai_khoan_id == taiKhoanId && t.ngay_bat_dau <= bayGio
                && (t.ngay_ket_thuc == null || t.ngay_ket_thuc > bayGio))
            .OrderByDescending(t => t.ngay_bat_dau)
            .Join(db.Set<goi_dich_vu>(), t => t.goi_dich_vu_id, g => g.Id, (t, g) => g)
            .FirstOrDefaultAsync(cancellationToken);

    public Task<goi_dich_vu?> DLFindByMaAsync(string ma, CancellationToken cancellationToken) =>
        db.Set<goi_dich_vu>().FirstOrDefaultAsync(g => g.ma == ma, cancellationToken);
}
