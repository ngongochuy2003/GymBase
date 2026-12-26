using GymBase.Base.Auth;
using GymBase.Base.Hosting;
using GymBase.Base.Paging;
using GymBase.BLThongBao.BLDotThongBao;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Controllers;

/// <summary>Gửi thông báo cho nhiều người: <c>/api/v1/web/thong-bao-he-thong</c>, chỉ Admin.</summary>
[Authorize(Roles = AppRoles.Admin)]
[Route("thong-bao-he-thong")]
public sealed class ThongBaoHeThongController(DotThongBaoService dotThongBaoService) : BaseApiController
{
    [HttpGet]
    public async Task<ActionResult<PagingResult<DotThongBaoDto>>> LayDanhSach([FromQuery] PagingRequest trang, CancellationToken ct) =>
        Ok(await dotThongBaoService.BLLayDanhSachAsync(trang, ct));

    /// <summary>Nhận đợt gửi rồi phát dần ở nền; không thu hồi được.</summary>
    [HttpPost]
    public async Task<ActionResult<DotThongBaoDto>> Tao(DotThongBaoCreateDto dto, CancellationToken ct) =>
        StatusCode(StatusCodes.Status202Accepted, await dotThongBaoService.BLTaoAsync(dto, ct));
}
