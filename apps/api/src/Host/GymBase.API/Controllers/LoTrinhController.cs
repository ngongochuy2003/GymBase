using GymBase.Base.Auth;
using GymBase.Base.Hosting;
using GymBase.Base.Paging;
using GymBase.BLBiz.BLLoTrinh;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Controllers;

/// <summary>Theo dõi lộ trình, chỉ đọc: <c>/api/v1/web/lo-trinh</c>, chỉ Admin. Không trả dữ liệu sức khỏe.</summary>
[Authorize(Roles = AppRoles.Admin)]
[Route("lo-trinh")]
public sealed class LoTrinhController(LoTrinhQuanTriService loTrinhService) : BaseApiController
{
    /// <param name="coPt">true: do PT tạo; false: học viên tự tạo.</param>
    [HttpGet]
    public async Task<ActionResult<PagingResult<LoTrinhQuanTriDto>>> LayDanhSach(
        [FromQuery(Name = "trang_thai")] string? trangThai,
        [FromQuery(Name = "loai_lo_trinh")] string? loai,
        [FromQuery(Name = "co_pt")] bool? coPt,
        [FromQuery] PagingRequest trang,
        CancellationToken ct) =>
        Ok(await loTrinhService.BLLayDanhSachAsync(trangThai, loai, coPt, trang, ct));
}
