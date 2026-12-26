using GymBase.Base.Auth;
using GymBase.Base.Hosting;
using GymBase.Base.Paging;
using GymBase.BLBiz.BLNhatKyQuanTri;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Controllers;

/// <summary>Nhật ký thao tác của Admin, chỉ đọc: <c>/api/v1/web/nhat-ky</c>, chỉ Admin.</summary>
[Authorize(Roles = AppRoles.Admin)]
[Route("nhat-ky")]
public sealed class NhatKyQuanTriController(NhatKyQuanTriService nhatKyService) : BaseApiController
{
    [HttpGet]
    public async Task<ActionResult<PagingResult<NhatKyQuanTriDto>>> LayDanhSach(
        [FromQuery] NhatKyQuanTriQuery query, CancellationToken ct) =>
        Ok(await nhatKyService.BLLayDanhSachAsync(query, ct));
}
