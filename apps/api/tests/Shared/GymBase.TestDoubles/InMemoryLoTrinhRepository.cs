using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.TestDoubles;

public sealed class InMemoryLoTrinhRepository(InMemoryStore<lo_trinh> store)
    : InMemoryBaseRepository<lo_trinh>(store), ILoTrinhRepository
{
    public Task<IReadOnlyList<lo_trinh>> DLGetCuaPtAsync(Guid ptId, CancellationToken cancellationToken)
    {
        IReadOnlyList<lo_trinh> list = Store.All()
            .Where(lt => lt.pt_id == ptId || lt.nguoi_tao_id == ptId)
            .OrderByDescending(lt => lt.ngay_tao)
            .ToList();
        return Task.FromResult(list);
    }

    public Task<IReadOnlyList<lo_trinh>> DLGetTheoIdsAsync(
        IReadOnlyCollection<Guid> ids,
        CancellationToken cancellationToken)
    {
        var set = ids.ToHashSet();
        IReadOnlyList<lo_trinh> list = Store.All()
            .Where(lt => set.Contains(lt.Id))
            .OrderByDescending(lt => lt.ngay_tao)
            .ToList();
        return Task.FromResult(list);
    }
}
