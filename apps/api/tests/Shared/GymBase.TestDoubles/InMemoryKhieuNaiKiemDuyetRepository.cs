using GymBase.Base.Paging;
using GymBase.DLFile.Contract;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.TestDoubles;

public sealed class InMemoryKhieuNaiKiemDuyetRepository(InMemoryStore<khieu_nai_kiem_duyet> store)
    : InMemoryBaseRepository<khieu_nai_kiem_duyet>(store), IKhieuNaiKiemDuyetRepository
{
    protected override IEnumerable<string?> GetSearchValues(khieu_nai_kiem_duyet entity) => [entity.ly_do, entity.ghi_chu_xu_ly];

    protected override QueryColumns<khieu_nai_kiem_duyet> AllowedColumns => KiemDuyetQueryColumns.KhieuNaiAllowed;

    public Task<khieu_nai_kiem_duyet?> DLFindByTepTinAndNguoiAsync(
        Guid tepTinId, Guid nguoiKhieuNaiId, CancellationToken ct = default) =>
        Task.FromResult(Store.All().FirstOrDefault(k => k.tep_tin_id == tepTinId && k.nguoi_khieu_nai_id == nguoiKhieuNaiId));

    public Task<IReadOnlyList<khieu_nai_kiem_duyet>> DLFindOpenByTepTinIdsAsync(
        IReadOnlyCollection<Guid> tepTinIds, CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyList<khieu_nai_kiem_duyet>>(
            Store.All()
                .Where(k => tepTinIds.Contains(k.tep_tin_id)
                            && k.trang_thai is TrangThaiKhieuNai.moi or TrangThaiKhieuNai.dang_xem_xet)
                .OrderBy(k => k.ngay_tao)
                .ToList());
}
