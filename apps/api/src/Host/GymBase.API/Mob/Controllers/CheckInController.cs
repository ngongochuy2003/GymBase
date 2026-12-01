using GymBase.Base.Hosting;
using GymBase.BLBiz.BLCheckIn;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Mob.Controllers;

/// <summary>
/// Check-in đã gửi trên kênh mobile: <c>/api/v1/mob/check-in</c>. Gửi lần đầu ở <c>lo-trinh/{id}/check-in</c>; quyền trên
/// từng check-in kiểm ở BL.
/// </summary>
[Authorize]
[Route("check-in")]
public sealed class CheckInController(CheckInService checkInService) : BaseApiController
{
    [HttpGet("{id:guid}")]
    public async Task<ActionResult<CheckInChiTietDto>> Xem(Guid id, CancellationToken cancellationToken) =>
        Ok(await checkInService.BLXemCheckInAsync(id, cancellationToken));

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<CheckInDaLuuDto>> Sua(
        Guid id, [FromBody] CheckInSuaDto dto, CancellationToken cancellationToken) =>
        Ok(await checkInService.BLSuaCheckInAsync(id, dto, cancellationToken));
}
