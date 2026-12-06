using GymBase.Base.Hosting;
using GymBase.BLBiz.BLLoTrinh;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Mob.Controllers;

/// <summary>
/// Quản lý lộ trình, lời mời học viên và tham gia lộ trình (OD-07): <c>/api/v1/mob/lo-trinh</c>.
/// </summary>
[Authorize]
[Route("lo-trinh")]
public sealed class LoTrinhController(LoTrinhService loTrinhService) : BaseApiController
{
    [HttpGet("ban-be-du-dieu-kien")]
    public async Task<ActionResult<IReadOnlyList<HocVienDuDieuKienDto>>> LayBanBeDuDieuKien(
        CancellationToken cancellationToken) =>
        Ok(await loTrinhService.BLLayBanBeDuDieuKienAsync(cancellationToken));

    [HttpGet("quan-ly")]
    public async Task<ActionResult<IReadOnlyList<LoTrinhDto>>> LayLoTrinhQuanLy(
        CancellationToken cancellationToken) =>
        Ok(await loTrinhService.BLLayLoTrinhQuanLyAsync(cancellationToken));

    [HttpGet("cua-toi")]
    public async Task<ActionResult<IReadOnlyList<LoTrinhDto>>> LayLoTrinhCuaToi(
        CancellationToken cancellationToken) =>
        Ok(await loTrinhService.BLLayLoTrinhCuaToiAsync(cancellationToken));

    [HttpGet("loi-moi")]
    public async Task<ActionResult<IReadOnlyList<LoiMoiLoTrinhDto>>> LayLoiMoi(
        CancellationToken cancellationToken) =>
        Ok(await loTrinhService.BLLayLoiMoiLoTrinhAsync(cancellationToken));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<LoTrinhDto>> LayChiTiet(
        Guid id,
        CancellationToken cancellationToken) =>
        Ok(await loTrinhService.BLXemChiTietLoTrinhAsync(id, cancellationToken));

    [HttpPost]
    public async Task<ActionResult<LoTrinhDto>> Tao(
        [FromBody] TaoLoTrinhDto dto,
        CancellationToken cancellationToken) =>
        Ok(await loTrinhService.BLTaoLoTrinhAsync(dto, cancellationToken));

    [HttpPost("{id:guid}/moi")]
    public async Task<ActionResult<ThanhVienLoTrinhDto>> MoiHocVien(
        Guid id,
        [FromBody] MoiHocVienLoTrinhDto dto,
        CancellationToken cancellationToken) =>
        Ok(await loTrinhService.BLMoiHocVienAsync(id, dto, cancellationToken));

    [HttpPost("loi-moi/{thanhVienId:guid}/chap-nhan")]
    public async Task<ActionResult<ThanhVienLoTrinhDto>> ChapNhanLoiMoi(
        Guid thanhVienId,
        [FromBody] PhanHoiLoiMoiLoTrinhDto? dto,
        CancellationToken cancellationToken) =>
        Ok(await loTrinhService.BLChapNhanLoiMoiAsync(thanhVienId, dto, cancellationToken));

    [HttpPost("loi-moi/{thanhVienId:guid}/tu-choi")]
    public async Task<ActionResult<ThanhVienLoTrinhDto>> TuChoiLoiMoi(
        Guid thanhVienId,
        [FromBody] PhanHoiLoiMoiLoTrinhDto? dto,
        CancellationToken cancellationToken) =>
        Ok(await loTrinhService.BLTuChoiLoiMoiAsync(thanhVienId, dto, cancellationToken));

    [HttpPost("{id:guid}/roi")]
    public async Task<ActionResult<ThanhVienLoTrinhDto>> RoiLoTrinh(
        Guid id,
        [FromBody] PhanHoiLoiMoiLoTrinhDto? dto,
        CancellationToken cancellationToken) =>
        Ok(await loTrinhService.BLRoiLoTrinhAsync(id, dto?.ly_do, cancellationToken));

    [HttpPost("{id:guid}/dong")]
    public async Task<ActionResult<LoTrinhDto>> DongLoTrinh(
        Guid id,
        [FromBody] DongLoTrinhDto dto,
        CancellationToken cancellationToken) =>
        Ok(await loTrinhService.BLDongLoTrinhAsync(id, dto, cancellationToken));
}
