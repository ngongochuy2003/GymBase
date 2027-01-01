using GymBase.Base.Crud;
using GymBase.Base.Paging;
using GymBase.Entities.Auth;
using GymBase.Entities.Auth.Enums;

namespace GymBase.DLAuth.Contract.DLKhangCao;

/// <summary>Truy cập bảng <c>khang_cao</c>.</summary>
public interface IKhangCaoRepository : IBaseRepository<khang_cao>
{
    Task<khang_cao?> DLFindMoiNhatAsync(Guid taiKhoanId, CancellationToken cancellationToken);

    /// <summary>Mới gửi trước; <paramref name="trangThai"/> null là mọi trạng thái.</summary>
    Task<PagingResult<khang_cao>> DLGetPageByTrangThaiAsync(
        TrangThaiKhangCao? trangThai, PagingRequest trang, CancellationToken cancellationToken);

    /// <summary>Đóng yêu cầu còn chờ khi tài khoản được mở khóa bằng cách khác.</summary>
    Task DLCloseChoDuyetAsync(Guid taiKhoanId, Guid? nguoiXuLyId, DateTime luc, CancellationToken cancellationToken);

    Task DLDeleteAllOfUserAsync(Guid taiKhoanId, CancellationToken cancellationToken);
}
