using GymBase.Base.Auth;
using GymBase.Base.Hosting;
using GymBase.Base.Hosting.Auth;
using GymBase.BLAuth.BLXacThuc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace GymBase.API.Controllers;

/// <summary>Admin bật, tắt đăng nhập hai lớp cho chính mình: <c>/api/v1/web/auth/hai-lop</c>.</summary>
[Authorize(Roles = AppRoles.Admin)]
[Route("auth/hai-lop")]
[EnableRateLimiting(AuthenticationExtensions.AuthRateLimitPolicy)]
public sealed class HaiLopController(HaiLopService haiLopService) : BaseApiController
{
    /// <summary>Tạo khóa mới cho ứng dụng xác thực. Chưa có hiệu lực tới khi gọi <c>bat</c> với mã đúng.</summary>
    [HttpPost("khoi-tao")]
    public async Task<ActionResult<KhoiTaoHaiLopKetQuaDto>> KhoiTao(KhoiTaoHaiLopDto dto, CancellationToken ct) =>
        Ok(await haiLopService.BLKhoiTaoAsync(dto, ct));

    [HttpPost("bat")]
    public async Task<IActionResult> Bat(BatHaiLopDto dto, CancellationToken ct)
    {
        await haiLopService.BLBatAsync(dto, ct);
        return NoContent();
    }

    [HttpPost("tat")]
    public async Task<IActionResult> Tat(TatHaiLopDto dto, CancellationToken ct)
    {
        await haiLopService.BLTatAsync(dto, ct);
        return NoContent();
    }
}
