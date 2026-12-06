using GymBase.Base.Crud;
using GymBase.Entities.Biz;

namespace GymBase.DLBiz.Contract.DLLoTrinh;

public interface ILoTrinhRepository : IBaseRepository<lo_trinh>
{
    Task<IReadOnlyList<lo_trinh>> DLGetCuaPtAsync(Guid ptId, CancellationToken cancellationToken);

    Task<IReadOnlyList<lo_trinh>> DLGetTheoIdsAsync(
        IReadOnlyCollection<Guid> ids,
        CancellationToken cancellationToken);
}
