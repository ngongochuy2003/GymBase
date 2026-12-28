using GymBase.Base.Hosting;
using GymBase.Base.Hosting.Auth;
using GymBase.Base.Paging;
using GymBase.BLBiz.BaiViet;
using GymBase.BLBiz.BLTimKiem;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace GymBase.API.Mob.Controllers;

/// <summary>Tìm người và bài viết cho mobile: <c>/api/v1/mob/tim-kiem</c>.</summary>
[Authorize]
[Route("tim-kiem")]
[EnableRateLimiting(AuthenticationExtensions.TimKiemRateLimitPolicy)]
public sealed class TimKiemController(TimKiemService timKiemService) : BaseApiController
{
    [HttpGet("nguoi")]
    public async Task<ActionResult<CursorResult<NguoiTimKiemDto>>> TimNguoi(
        [FromQuery] TimNguoiRequest request, CancellationToken cancellationToken) =>
        Ok(await timKiemService.BLTimNguoiAsync(request, cancellationToken));

    [HttpGet("bai-viet")]
    public async Task<ActionResult<CursorResult<BaiVietDto>>> TimBaiViet(
        [FromQuery] TimKiemRequest request, CancellationToken cancellationToken) =>
        Ok(await timKiemService.BLTimBaiVietAsync(request, cancellationToken));
}
