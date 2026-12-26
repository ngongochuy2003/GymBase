using GymBase.Base.Auth;
using GymBase.Base.Hosting;
using GymBase.Base.Paging;
using GymBase.BLBiz.BLGoiDichVu;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Controllers;

/// <summary>Gói dịch vụ, hạn mức và gán gói cho tài khoản: <c>/api/v1/web/goi-dich-vu</c>, chỉ Admin.</summary>
[Authorize(Roles = AppRoles.Admin)]
[Route("goi-dich-vu")]
public sealed class GoiDichVuController(GoiDichVuQuanTriService goiDichVuService) : BaseApiController
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<GoiDichVuDto>>> LayDanhSach(CancellationToken ct) =>
        Ok(await goiDichVuService.BLLayDanhSachAsync(ct));

    [HttpPost]
    public async Task<ActionResult<GoiDichVuDto>> Them(GoiDichVuCreateDto dto, CancellationToken ct) =>
        StatusCode(StatusCodes.Status201Created, await goiDichVuService.BLThemAsync(dto, ct));

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<GoiDichVuDto>> Sua(Guid id, GoiDichVuUpdateDto dto, CancellationToken ct) =>
        Ok(await goiDichVuService.BLSuaAsync(id, dto, ct));

    /// <summary>Tài khoản đang được gán gói này; gói mặc định thì trống vì không cần gán.</summary>
    [HttpGet("{id:guid}/tai-khoan")]
    public async Task<ActionResult<PagingResult<TaiKhoanDungGoiDto>>> LayTaiKhoan(
        Guid id, [FromQuery] PagingRequest trang, CancellationToken ct) =>
        Ok(await goiDichVuService.BLLayTaiKhoanAsync(id, trang, ct));

    /// <summary>Đổi gói của một tài khoản, có hiệu lực ngay.</summary>
    [HttpPost("{id:guid}/gan")]
    public async Task<IActionResult> Gan(Guid id, GanGoiDto dto, CancellationToken ct)
    {
        await goiDichVuService.BLGanAsync(id, dto, ct);
        return NoContent();
    }
}
