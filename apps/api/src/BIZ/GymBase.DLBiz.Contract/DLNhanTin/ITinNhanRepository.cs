using GymBase.Base.Crud;
using GymBase.Entities.Biz;

namespace GymBase.DLBiz.Contract.DLNhanTin;

public interface ITinNhanRepository : IBaseRepository<tin_nhan>
{
    Task<tin_nhan?> DLFindByClientKeyAsync(
        Guid nguoiGuiId,
        Guid maTinNhanClient,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<tin_nhan>> DLGetTheoCuocTroChuyenAsync(
        Guid cuocTroChuyenId,
        int limit,
        DateTime? truocNgay,
        CancellationToken cancellationToken);

    Task<tin_nhan?> DLFindTinCuoiAsync(Guid cuocTroChuyenId, CancellationToken cancellationToken);

    Task<int> DLCountCuaNguoiGuiAsync(
        Guid cuocTroChuyenId,
        Guid nguoiGuiId,
        CancellationToken cancellationToken);

    Task<int> DLCountChuaDocAsync(
        Guid cuocTroChuyenId,
        Guid taiKhoanId,
        DateTime? ngayDocDen,
        CancellationToken cancellationToken);
}
