using GymBase.Base.Crud;
using GymBase.Entities.Biz;

namespace GymBase.DLFile.Contract;

public interface IKetQuaKiemDuyetRepository : IBaseRepository<ket_qua_kiem_duyet>
{
    Task<ket_qua_kiem_duyet?> DLFindLatestByTepTinIdAsync(Guid tepTinId, CancellationToken ct = default);

    Task<IReadOnlyList<ket_qua_kiem_duyet>> DLFindByTepTinIdAsync(Guid tepTinId, CancellationToken ct = default);

    Task<IReadOnlyDictionary<Guid, ket_qua_kiem_duyet>> DLFindLatestByTepTinIdsAsync(
        IReadOnlyCollection<Guid> tepTinIds, CancellationToken ct = default);
}
