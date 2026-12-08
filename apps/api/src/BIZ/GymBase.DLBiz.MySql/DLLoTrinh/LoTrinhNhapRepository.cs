using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.Entities.Biz;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLLoTrinh;

/// <summary>Bảng <c>lo_trinh_nhap</c> trên MySQL.</summary>
public sealed class LoTrinhNhapRepository(AppDbContext db) : ILoTrinhNhapRepository
{
    public Task<lo_trinh_nhap?> DLFindByNguoiTaoAsync(Guid nguoiTaoId, CancellationToken cancellationToken) =>
        db.Set<lo_trinh_nhap>().FirstOrDefaultAsync(n => n.nguoi_tao_id == nguoiTaoId, cancellationToken);

    public Task DLInsertAsync(lo_trinh_nhap nhap, CancellationToken cancellationToken)
    {
        db.Add(nhap);
        return db.SaveChangesAsync(cancellationToken);
    }

    public Task DLUpdateAsync(lo_trinh_nhap nhap, CancellationToken cancellationToken)
    {
        db.Update(nhap);
        return db.SaveChangesAsync(cancellationToken);
    }

    public Task DLDeleteByNguoiTaoAsync(Guid nguoiTaoId, CancellationToken cancellationToken) =>
        db.Set<lo_trinh_nhap>().Where(n => n.nguoi_tao_id == nguoiTaoId).ExecuteDeleteAsync(cancellationToken);
}
