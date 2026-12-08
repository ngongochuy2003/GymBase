using GymBase.Base.Auth;
using GymBase.Base.Exceptions;
using GymBase.Base.Paging;
using GymBase.DLBiz.Contract.DLKetBan;
using GymBase.ModuleContracts.TepTin;

namespace GymBase.BLBiz.BLKetBan;

/// <summary>Quan hệ bạn bè. Hiện chỉ đọc danh sách bạn; gửi và trả lời lời mời kết bạn chưa có API.</summary>
public sealed class KetBanService(IKetBanRepository ketBans, IFileUrlProvider fileUrls, ICurrentUser currentUser)
{
    /// <summary>Bạn của người đang đăng nhập, phân trang và tìm theo tên hiển thị.</summary>
    public async Task<PagingResult<BanBeDto>> BLLayBanBeAsync(PagingRequest request, CancellationToken cancellationToken)
    {
        var taiKhoanId = currentUser.UserId ?? throw new UnauthorizedException();
        var trang = await ketBans.DLGetBanBePagingAsync(taiKhoanId, request.Normalize(), cancellationToken);

        var anhIds = trang.data.Select(b => b.anh_dai_dien_tep_tin_id).OfType<Guid>().ToList();
        var urls = await fileUrls.BLLayUrlsAsync(taiKhoanId, anhIds, cancellationToken);

        return trang.Map(b => new BanBeDto(
            b.tai_khoan_id,
            b.ten_hien_thi,
            b.ten_nguoi_dung,
            b.anh_dai_dien_tep_tin_id is { } anhId && urls.TryGetValue(anhId, out var url) ? url.Url : null));
    }
}
