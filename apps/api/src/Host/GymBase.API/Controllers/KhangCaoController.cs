using GymBase.Base.Auth;
using GymBase.Base.Hosting;
using GymBase.Base.Paging;
using GymBase.BLAuth.BLKhangCao;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Controllers;

/// <summary>Kháng cáo khóa tài khoản: <c>/api/v1/web/khang-cao</c>, chỉ Admin.</summary>
[Authorize(Roles = AppRoles.Admin)]
[Route("khang-cao")]
public sealed class KhangCaoController(KhangCaoService khangCaoService) : BaseApiController
{
    [HttpGet]
    public async Task<ActionResult<PagingResult<KhangCaoDto>>> LayDanhSach(
        [FromQuery] string? trang_thai, [FromQuery] PagingRequest trang, CancellationToken cancellationToken) =>
        Ok(await khangCaoService.BLLayDanhSachAsync(trang_thai, trang, cancellationToken));

    /// <summary>Chấp nhận yêu cầu và mở khóa tài khoản.</summary>
    [HttpPost("{id:guid}/duyet")]
    public async Task<IActionResult> Duyet(Guid id, CancellationToken cancellationToken)
    {
        await khangCaoService.BLDuyetAsync(id, cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/tu-choi")]
    public async Task<IActionResult> TuChoi(Guid id, KhangCaoTuChoiDto dto, CancellationToken cancellationToken)
    {
        await khangCaoService.BLTuChoiAsync(id, dto, cancellationToken);
        return NoContent();
    }
}
