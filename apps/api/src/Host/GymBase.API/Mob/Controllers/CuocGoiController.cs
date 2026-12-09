using GymBase.Base.Hosting;
using GymBase.BLBiz.BLCuocGoi;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Mob.Controllers;

/// <summary>API cuộc gọi 1-1: <c>/api/v1/mob/cuoc-goi</c> (docs/architecture/nhan-tin-goi-dien.md, mục 2.9).</summary>
[Authorize]
[Route("cuoc-goi")]
public sealed class CuocGoiController(CuocGoiService cuocGoiService) : BaseApiController
{
    /// <summary>Bắt đầu gọi; trả token vào phòng cho người gọi, hoặc cuộc đã kết thúc <c>ban</c> nếu người nhận đang bận.</summary>
    [HttpPost]
    public async Task<ActionResult<CuocGoiDto>> BatDau(
        [FromBody] BatDauCuocGoiDto dto,
        CancellationToken cancellationToken) =>
        Ok(await cuocGoiService.BLBatDauAsync(dto, cancellationToken));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<CuocGoiDto>> Xem(Guid id, CancellationToken cancellationToken) =>
        Ok(await cuocGoiService.BLXemAsync(id, cancellationToken));

    [HttpPost("{id:guid}/nghe")]
    public async Task<ActionResult<CuocGoiDto>> Nghe(
        Guid id,
        [FromBody] NgheCuocGoiDto? dto,
        CancellationToken cancellationToken) =>
        Ok(await cuocGoiService.BLNgheAsync(id, dto, cancellationToken));

    [HttpPost("{id:guid}/tu-choi")]
    public async Task<ActionResult<CuocGoiDto>> TuChoi(Guid id, CancellationToken cancellationToken) =>
        Ok(await cuocGoiService.BLTuChoiAsync(id, cancellationToken));

    /// <summary>Người gọi hủy khi còn đổ chuông, hoặc ai đó tắt khi đang nói.</summary>
    [HttpPost("{id:guid}/ket-thuc")]
    public async Task<ActionResult<CuocGoiDto>> KetThuc(Guid id, CancellationToken cancellationToken) =>
        Ok(await cuocGoiService.BLKetThucAsync(id, cancellationToken));
}
