using GymBase.Base.Hosting;
using GymBase.Base.Paging;
using GymBase.BLBiz.BLLoTrinh;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Mob.Controllers;

/// <summary>Lộ trình trên kênh mobile: <c>/api/v1/mob/lo-trinh</c>. Quyền trên từng lộ trình kiểm ở BL.</summary>
[Authorize]
[Route("lo-trinh")]
public sealed class LoTrinhController(
    LoTrinhService loTrinhService, LoTrinhNhapService nhapService, LoiMoiService loiMoiService) : BaseApiController
{
    [HttpGet("nhap")]
    public async Task<ActionResult<LoTrinhNhapDto>> XemNhap(CancellationToken cancellationToken) =>
        Ok(await nhapService.BLXemNhapAsync(cancellationToken));

    [HttpPut("nhap")]
    public async Task<IActionResult> LuuNhap([FromBody] LoTrinhNhapLuuDto dto, CancellationToken cancellationToken)
    {
        await nhapService.BLLuuNhapAsync(dto, cancellationToken);
        return NoContent();
    }

    [HttpDelete("nhap")]
    public async Task<IActionResult> XoaNhap(CancellationToken cancellationToken)
    {
        await nhapService.BLXoaNhapAsync(cancellationToken);
        return NoContent();
    }

    [HttpPost]
    public async Task<ActionResult<LoTrinhDaTaoDto>> Tao(
        [FromBody] LoTrinhTaoDto dto, CancellationToken cancellationToken)
    {
        var daTao = await loTrinhService.BLTaoLoTrinhAsync(dto, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, daTao);
    }

    /// <summary><c>trang_thai</c>, <c>thang</c> (<c>yyyy-MM</c>) để lọc; <c>page</c>, <c>page_size</c> phân trang.</summary>
    [HttpGet("quan-ly")]
    public async Task<ActionResult<TrangLoTrinhQuanLyDto>> LayQuanLy(
        [FromQuery(Name = "trang_thai")] string? trangThai,
        [FromQuery] string? thang,
        [FromQuery] PagingRequest request,
        CancellationToken cancellationToken) =>
        Ok(await loTrinhService.BLLayLoTrinhQuanLyAsync(trangThai, thang, request, cancellationToken));

    [HttpGet("cua-toi")]
    public async Task<ActionResult<LoTrinhCuaToiDanhSachDto>> LayCuaToi(CancellationToken cancellationToken) =>
        Ok(await loTrinhService.BLLayLoTrinhCuaToiAsync(cancellationToken));

    [HttpPost("{id:guid}/tham-gia")]
    public async Task<IActionResult> ThamGia(Guid id, CancellationToken cancellationToken)
    {
        await loiMoiService.BLThamGiaAsync(id, cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/tu-choi")]
    public async Task<IActionResult> TuChoi(Guid id, CancellationToken cancellationToken)
    {
        await loiMoiService.BLTuChoiAsync(id, cancellationToken);
        return NoContent();
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<LoTrinhChiTietDto>> Xem(Guid id, CancellationToken cancellationToken) =>
        Ok(await loTrinhService.BLXemLoTrinhAsync(id, cancellationToken));

    [HttpGet("{id:guid}/ke-hoach")]
    public async Task<ActionResult<KeHoachDto>> XemKeHoach(Guid id, CancellationToken cancellationToken) =>
        Ok(await loTrinhService.BLXemKeHoachAsync(id, cancellationToken));
}
