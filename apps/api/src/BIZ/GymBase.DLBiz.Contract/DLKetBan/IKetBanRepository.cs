using GymBase.Base.Crud;
using GymBase.Base.Paging;
using GymBase.Entities.Biz;

namespace GymBase.DLBiz.Contract.DLKetBan;

/// <summary>
/// Một người bạn đọc từ <c>ket_ban</c> kèm phần hồ sơ công khai. Người chưa lập hồ sơ chưa có tên hiển thị nên không nằm
/// trong danh sách.
/// </summary>
public sealed record BanBe(Guid tai_khoan_id, string ten_hien_thi, string? ten_nguoi_dung, Guid? anh_dai_dien_tep_tin_id);

/// <summary>Truy cập bảng <c>ket_ban</c>.</summary>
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

    /// <summary>
    /// Bạn của một tài khoản (quan hệ <c>da_chap_nhan</c>, gửi theo chiều nào cũng tính), xếp theo tên hiển thị.
    /// <c>request.search</c> lọc theo tên hiển thị; <c>sort</c> và <c>filter</c> không dùng. <paramref name="request"/> đã
    /// <c>Normalize</c>.
    /// </summary>
    Task<PagingResult<BanBe>> DLGetBanBePagingAsync(Guid taiKhoanId, PagingRequest request, CancellationToken cancellationToken);

    /// <summary>Những id trong <paramref name="nguoiKhacIds"/> là bạn (quan hệ <c>da_chap_nhan</c>) của tài khoản.</summary>
    Task<IReadOnlyList<Guid>> DLFindBanIdsAsync(
        Guid taiKhoanId, IReadOnlyCollection<Guid> nguoiKhacIds, CancellationToken cancellationToken);
}
