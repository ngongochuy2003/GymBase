using GymBase.Base.Crud;
using GymBase.Entities.Biz;

namespace GymBase.DLBiz.Contract.DLGoiDichVu;

/// <summary>Truy cập bảng <c>goi_dich_vu</c>.</summary>
public interface IGoiDichVuRepository : IBaseRepository<goi_dich_vu>
{
    /// <summary>Gói tài khoản đang dùng tại <paramref name="bayGio"/> (UTC); nhiều gói còn hiệu lực thì lấy gói bắt đầu sau cùng.</summary>
    Task<goi_dich_vu?> DLFindDangDungAsync(Guid taiKhoanId, DateTime bayGio, CancellationToken cancellationToken);

    Task<goi_dich_vu?> DLFindByMaAsync(string ma, CancellationToken cancellationToken);

    /// <summary>Mọi gói, cũ nhất trước.</summary>
    Task<IReadOnlyList<goi_dich_vu>> DLGetTatCaAsync(CancellationToken cancellationToken);
}
