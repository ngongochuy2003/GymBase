using GymBase.Base.Crud;
using GymBase.Entities.Biz;

namespace GymBase.DLFile.Contract;

public interface IKhieuNaiKiemDuyetRepository : IBaseRepository<khieu_nai_kiem_duyet>
{
    Task<khieu_nai_kiem_duyet?> DLFindByTepTinAndNguoiAsync(
        Guid tepTinId, Guid nguoiKhieuNaiId, CancellationToken ct = default);

    Task<IReadOnlyList<khieu_nai_kiem_duyet>> DLFindOpenByTepTinIdsAsync(
        IReadOnlyCollection<Guid> tepTinIds, CancellationToken ct = default);
}
