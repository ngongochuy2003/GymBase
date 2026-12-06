using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.Entities.Biz;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLLoTrinh;

public sealed class LoTrinhRepository(AppDbContext db) : BaseRepository<lo_trinh>(db), ILoTrinhRepository
{
    public async Task<IReadOnlyList<lo_trinh>> DLGetCuaPtAsync(Guid ptId, CancellationToken cancellationToken) =>
        await Set.AsNoTracking()
            .Where(lt => lt.pt_id == ptId || lt.nguoi_tao_id == ptId)
            .OrderByDescending(lt => lt.ngay_tao)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<lo_trinh>> DLGetTheoIdsAsync(
        IReadOnlyCollection<Guid> ids,
        CancellationToken cancellationToken)
    {
        if (ids.Count == 0)
        {
            return [];
        }

        return await Set.AsNoTracking()
            .Where(lt => ids.Contains(lt.Id))
            .OrderByDescending(lt => lt.ngay_tao)
            .ToListAsync(cancellationToken);
    }
}
