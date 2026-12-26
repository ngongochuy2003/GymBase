using GymBase.Base.Auth;
using GymBase.Base.Hosting;
using GymBase.BLBiz.BLHoSo;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Controllers;

/// <summary>Hồ sơ và hoạt động của một tài khoản: <c>/api/v1/web/users/{id}/ho-so</c>, chỉ Admin.</summary>
[Authorize(Roles = AppRoles.Admin)]
[Route("users/{id:guid}/ho-so")]
public sealed class HoSoNguoiDungController(HoSoQuanTriService hoSoService) : BaseApiController
{
    /// <summary>Hồ sơ, gói, thiết bị và số liệu hoạt động; không có dữ liệu sức khỏe.</summary>
    [HttpGet]
    public async Task<ActionResult<HoSoQuanTriDto>> Lay(Guid id, CancellationToken cancellationToken) =>
        Ok(await hoSoService.BLLayAsync(id, cancellationToken));
}
