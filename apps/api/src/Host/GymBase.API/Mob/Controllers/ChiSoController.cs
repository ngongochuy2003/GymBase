using GymBase.Base.Hosting;
using GymBase.BLBiz.BLChiSo;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Mob.Controllers;

/// <summary>
/// Số đo đã ghi trên kênh mobile: <c>/api/v1/mob/chi-so</c>. Ghi ở <c>lo-trinh/{id}/chi-so/{lichNhiemVuId}</c>; chỉ chủ
/// ảnh đổi được chế độ xem, kiểm ở BL.
/// </summary>
[Authorize]
[Route("chi-so")]
public sealed class ChiSoController(ChiSoService chiSoService) : BaseApiController
{
    [HttpPut("{id:guid}/che-do-xem")]
    public async Task<IActionResult> DoiCheDoXem(
        Guid id, [FromBody] ChiSoCheDoXemDto dto, CancellationToken cancellationToken)
    {
        await chiSoService.BLDoiCheDoXemAsync(id, dto, cancellationToken);
        return NoContent();
    }
}
