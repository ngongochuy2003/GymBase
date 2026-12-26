using System.Linq.Expressions;
using GymBase.Base.Paging;
using GymBase.DLFile.Contract;
using GymBase.Entities.Biz;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLFile.MySql;

public sealed class KetQuaKiemDuyetRepository(AppDbContext db) : BaseRepository<ket_qua_kiem_duyet>(db), IKetQuaKiemDuyetRepository
{
    protected override IReadOnlyList<Expression<Func<ket_qua_kiem_duyet, string?>>> SearchColumns { get; } =
        [e => e.ma_ly_do, e => e.model_version, e => e.ghi_chu];

    protected override QueryColumns<ket_qua_kiem_duyet> AllowedColumns => KiemDuyetQueryColumns.KetQuaAllowed;

    public Task<ket_qua_kiem_duyet?> DLFindLatestByTepTinIdAsync(Guid tepTinId, CancellationToken ct = default) =>
        Set.AsNoTracking()
            .Where(k => k.tep_tin_id == tepTinId)
            .OrderByDescending(k => k.ngay_duyet)
            .FirstOrDefaultAsync(ct);

    public async Task<IReadOnlyList<ket_qua_kiem_duyet>> DLFindByTepTinIdAsync(Guid tepTinId, CancellationToken ct = default) =>
        await Set.AsNoTracking()
            .Where(k => k.tep_tin_id == tepTinId)
            .OrderByDescending(k => k.ngay_duyet)
            .ToListAsync(ct);

    public async Task<IReadOnlyDictionary<Guid, ket_qua_kiem_duyet>> DLFindLatestByTepTinIdsAsync(
        IReadOnlyCollection<Guid> tepTinIds, CancellationToken ct = default)
    {
        if (tepTinIds.Count == 0)
        {
            return new Dictionary<Guid, ket_qua_kiem_duyet>();
        }

        var tatCa = await Set.AsNoTracking()
            .Where(k => tepTinIds.Contains(k.tep_tin_id))
            .OrderByDescending(k => k.ngay_duyet)
            .ToListAsync(ct);

        var ketQua = new Dictionary<Guid, ket_qua_kiem_duyet>();
        foreach (var item in tatCa)
        {
            ketQua.TryAdd(item.tep_tin_id, item);
        }

        return ketQua;
    }
}
