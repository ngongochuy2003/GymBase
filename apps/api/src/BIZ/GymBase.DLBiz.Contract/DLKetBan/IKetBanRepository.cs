using GymBase.Base.Paging;

namespace GymBase.DLBiz.Contract.DLKetBan;

/// <summary>
/// Một người bạn đọc từ <c>ket_ban</c> kèm phần hồ sơ công khai. Người chưa lập hồ sơ chưa có tên hiển thị nên không nằm
/// trong danh sách.
/// </summary>
public sealed record BanBe(Guid tai_khoan_id, string ten_hien_thi, string? ten_nguoi_dung, Guid? anh_dai_dien_tep_tin_id);

/// <summary>Đọc bảng <c>ket_ban</c>.</summary>
public interface IKetBanRepository
{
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
