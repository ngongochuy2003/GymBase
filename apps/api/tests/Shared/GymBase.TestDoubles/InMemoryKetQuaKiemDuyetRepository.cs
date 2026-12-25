using GymBase.Base.Paging;
using GymBase.DLFile.Contract;
using GymBase.Entities.Biz;

namespace GymBase.TestDoubles;

public sealed class InMemoryKetQuaKiemDuyetRepository(InMemoryStore<ket_qua_kiem_duyet> store)
    : InMemoryBaseRepository<ket_qua_kiem_duyet>(store), IKetQuaKiemDuyetRepository
{
    protected override IEnumerable<string?> GetSearchValues(ket_qua_kiem_duyet entity) =>
        [entity.ma_ly_do, entity.model_version, entity.ghi_chu];

    protected override QueryColumns<ket_qua_kiem_duyet> AllowedColumns => KiemDuyetQueryColumns.KetQuaAllowed;

    public Task<ket_qua_kiem_duyet?> DLFindLatestByTepTinIdAsync(Guid tepTinId, CancellationToken ct = default) =>
        Task.FromResult(Store.All().Where(k => k.tep_tin_id == tepTinId).OrderByDescending(k => k.ngay_duyet).FirstOrDefault());

    public Task<IReadOnlyList<ket_qua_kiem_duyet>> DLFindByTepTinIdAsync(Guid tepTinId, CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyList<ket_qua_kiem_duyet>>(
            Store.All().Where(k => k.tep_tin_id == tepTinId).OrderByDescending(k => k.ngay_duyet).ToList());

    public Task<IReadOnlyDictionary<Guid, ket_qua_kiem_duyet>> DLFindLatestByTepTinIdsAsync(
        IReadOnlyCollection<Guid> tepTinIds, CancellationToken ct = default)
    {
        var ketQua = new Dictionary<Guid, ket_qua_kiem_duyet>();
        foreach (var item in Store.All().Where(k => tepTinIds.Contains(k.tep_tin_id)).OrderByDescending(k => k.ngay_duyet))
        {
            ketQua.TryAdd(item.tep_tin_id, item);
        }

        return Task.FromResult<IReadOnlyDictionary<Guid, ket_qua_kiem_duyet>>(ketQua);
    }
}
