using GymBase.Base.Hosting;
using GymBase.Base.Paging;
using GymBase.BLBiz.BLKetBan;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Mob.Controllers;

/// <summary>Danh sách bạn của người gọi trên kênh mobile: <c>/api/v1/mob/ban-be</c>.</summary>
[Authorize]
[Route("ban-be")]
public sealed class BanBeController(KetBanService ketBanService) : BaseApiController
{
    /// <summary>Chỉ quan hệ đã chấp nhận. <c>page</c>, <c>page_size</c> phân trang; <c>search</c> tìm theo tên hiển thị.</summary>
    [HttpGet]
    public async Task<ActionResult<PagingResult<BanBeDto>>> Lay(
        [FromQuery] PagingRequest request, CancellationToken cancellationToken) =>
        Ok(await ketBanService.BLLayBanBeAsync(request, cancellationToken));
}
