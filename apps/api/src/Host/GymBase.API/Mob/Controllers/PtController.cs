using GymBase.Base.Hosting;
using GymBase.Base.Paging;
using GymBase.BLBiz.BLPt;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Mob.Controllers;

/// <summary>
/// Tìm kiếm & lọc danh sách PT công khai: <c>/api/v1/mob/pt</c>. Không hỗ trợ tìm kiếm tự do bằng text (QA01).
/// </summary>
[Authorize]
[Route("pt")]
public sealed class PtController(PtService ptService) : BaseApiController
{
    [HttpGet]
    public async Task<ActionResult<PagingResult<PtTomTatDto>>> TimPt(
        [FromQuery] string? ma_tinh_thanh,
        [FromQuery] string? ma_phuong_xa,
        [FromQuery] string? kinh_nghiem,
        [FromQuery] string? chuyen_mon,
        [FromQuery] int page = 1,
        [FromQuery] int page_size = 20,
        CancellationToken cancellationToken = default) =>
        Ok(await ptService.BLTimPtAsync(
            ma_tinh_thanh,
            ma_phuong_xa,
            kinh_nghiem,
            chuyen_mon,
            page,
            page_size,
            cancellationToken));
}
