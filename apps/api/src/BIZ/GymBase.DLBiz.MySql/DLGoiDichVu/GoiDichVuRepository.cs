using GymBase.DLBiz.Contract.DLGoiDichVu;
using GymBase.Entities.Biz;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLGoiDichVu;

/// <summary>Truy vấn gói dịch vụ trên MySQL.</summary>
public sealed class GoiDichVuRepository(AppDbContext db) : BaseRepository<goi_dich_vu>(db), IGoiDichVuRepository
{
    public Task<goi_dich_vu?> DLFindDangDungAsync(Guid taiKhoanId, DateTime bayGio, CancellationToken cancellationToken) =>
        Db.Set<tai_khoan_goi>()
            .Where(t => t.tai_khoan_id == taiKhoanId && t.ngay_bat_dau <= bayGio
                && (t.ngay_ket_thuc == null || t.ngay_ket_thuc > bayGio))
            .OrderByDescending(t => t.ngay_bat_dau)
            .Join(Set, t => t.goi_dich_vu_id, g => g.Id, (t, g) => g)
            .FirstOrDefaultAsync(cancellationToken);

    public Task<goi_dich_vu?> DLFindByMaAsync(string ma, CancellationToken cancellationToken) =>
        Set.FirstOrDefaultAsync(g => g.ma == ma, cancellationToken);

    public async Task<IReadOnlyList<goi_dich_vu>> DLGetTatCaAsync(CancellationToken cancellationToken) =>
        await Set.OrderBy(g => g.ngay_tao).ThenBy(g => g.ma).ToListAsync(cancellationToken);
}
