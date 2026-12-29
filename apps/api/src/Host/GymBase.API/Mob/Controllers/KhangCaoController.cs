using GymBase.Base.Hosting;
using GymBase.Base.Hosting.Auth;
using GymBase.BLAuth.BLKhangCao;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace GymBase.API.Mob.Controllers;

/// <summary>
/// Người bị khóa xem tình trạng và gửi kháng cáo: <c>/api/v1/mob/khang-cao</c>. Không có phiên đăng nhập, xác thực bằng mã
/// nhận được khi đăng nhập bị từ chối.
/// </summary>
[AllowAnonymous]
[Route("khang-cao")]
[EnableRateLimiting(AuthenticationExtensions.AuthRateLimitPolicy)]
public sealed class KhangCaoController(KhangCaoService khangCaoService) : BaseApiController
{
    [HttpPost("tinh-trang")]
    public async Task<ActionResult<TinhTrangKhoaDto>> TinhTrang(MaKhangCaoDto dto, CancellationToken cancellationToken) =>
        Ok(await khangCaoService.BLXemTinhTrangAsync(dto, cancellationToken));

    [HttpPost]
    public async Task<IActionResult> Gui(KhangCaoGuiDto dto, CancellationToken cancellationToken)
    {
        await khangCaoService.BLGuiAsync(dto, cancellationToken);
        return NoContent();
    }
}
