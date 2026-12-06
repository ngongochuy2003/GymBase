using GymBase.Base.Crud;
using GymBase.Entities.Biz;

namespace GymBase.DLBiz.Contract.DLKetBan;

public interface IKetBanRepository : IBaseRepository<ket_ban>
{
    /// <summary>Tìm lời mời chờ phản hồi hoặc quan hệ bạn bè đang hiệu lực giữa hai tài khoản (không phân biệt chiều).</summary>
    Task<ket_ban?> DLFindHieuLucAsync(Guid taiKhoanA, Guid taiKhoanB, CancellationToken cancellationToken);

    /// <summary>Danh sách ID các tài khoản đang là bạn bè (<c>da_chap_nhan</c>) của <paramref name="taiKhoanId"/>.</summary>
    Task<IReadOnlyList<Guid>> DLGetBanBeIdsAsync(Guid taiKhoanId, CancellationToken cancellationToken);

    /// <summary>Danh sách lời mời đang chờ phản hồi gửi tới <paramref name="taiKhoanId"/>.</summary>
    Task<IReadOnlyList<ket_ban>> DLGetLoiMoiNhanAsync(Guid taiKhoanId, CancellationToken cancellationToken);

    /// <summary>Danh sách lời mời đang chờ phản hồi do <paramref name="taiKhoanId"/> đã gửi.</summary>
    Task<IReadOnlyList<ket_ban>> DLGetLoiMoiDaGuiAsync(Guid taiKhoanId, CancellationToken cancellationToken);
}
