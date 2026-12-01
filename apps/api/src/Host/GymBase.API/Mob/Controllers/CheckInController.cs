using GymBase.Base.Hosting;
using GymBase.Base.Paging;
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
public sealed class CheckInController(CheckInService checkInService, DanhGiaCheckInService danhGiaService)
    : BaseApiController
{
    /// <summary><c>lo_trinh_id</c> để lọc một lộ trình; <c>page</c>, <c>page_size</c> phân trang.</summary>
    [HttpGet("cho-duyet")]
    public async Task<ActionResult<PagingResult<CheckInChoDuyetDto>>> LayChoDuyet(
        [FromQuery(Name = "lo_trinh_id")] Guid? loTrinhId,
        [FromQuery] PagingRequest request,
        CancellationToken cancellationToken) =>
        Ok(await danhGiaService.BLLayCheckInChoDuyetAsync(loTrinhId, request, cancellationToken));

    [HttpPost("duyet-nhieu")]
    public async Task<ActionResult<CheckInDuyetNhieuDto>> DuyetNhieu(
        [FromBody] DuyetNhieuCheckInDto dto, CancellationToken cancellationToken) =>
        Ok(await danhGiaService.BLDuyetNhieuCheckInAsync(dto, cancellationToken));

    [HttpPost("{id:guid}/danh-gia")]
    public async Task<ActionResult<CheckInDaLuuDto>> DanhGia(
        Guid id, [FromBody] DanhGiaCheckInDto dto, CancellationToken cancellationToken) =>
        Ok(await danhGiaService.BLDanhGiaCheckInAsync(id, dto, cancellationToken));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<CheckInChiTietDto>> Xem(Guid id, CancellationToken cancellationToken) =>
        Ok(await checkInService.BLXemCheckInAsync(id, cancellationToken));

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<CheckInDaLuuDto>> Sua(
        Guid id, [FromBody] CheckInSuaDto dto, CancellationToken cancellationToken) =>
        Ok(await checkInService.BLSuaCheckInAsync(id, dto, cancellationToken));
}
