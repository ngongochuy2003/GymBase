using GymBase.Base.Hosting;
using GymBase.BLBiz.BLNhanTin;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Mob.Controllers;

/// <summary>
/// API nhắn tin trực tiếp, Nhóm chat và tin nhắn chờ: <c>/api/v1/mob/tin-nhan</c>.
/// </summary>
[Authorize]
[Route("tin-nhan")]
public sealed class TinNhanController(NhanTinService nhanTinService) : BaseApiController
{
    [HttpGet("hoi-thoai")]
    public async Task<ActionResult<IReadOnlyList<CuocTroChuyenDto>>> LayDanhSachHoiThoai(
        [FromQuery] string? nhom,
        [FromQuery] int limit = 0,
        [FromQuery] DateTime? truoc_ngay = null,
        [FromQuery] Guid? truoc_id = null,
        CancellationToken cancellationToken = default) =>
        Ok(await nhanTinService.BLLayDanhSachHoiThoaiAsync(nhom, limit, truoc_ngay, truoc_id, cancellationToken));

    [HttpGet("hoi-thoai/{id:guid}")]
    public async Task<ActionResult<CuocTroChuyenDto>> LayHoiThoai(
        Guid id,
        CancellationToken cancellationToken) =>
        Ok(await nhanTinService.BLXemHoiThoaiAsync(id, cancellationToken));

    [HttpGet("hoi-thoai/lo-trinh/{loTrinhId:guid}")]
    public async Task<ActionResult<CuocTroChuyenDto>> LayNhomChatCuaLoTrinh(
        Guid loTrinhId,
        CancellationToken cancellationToken) =>
        Ok(await nhanTinService.BLXemNhomChatCuaLoTrinhAsync(loTrinhId, cancellationToken));

    [HttpGet("hoi-thoai/{id:guid}/thanh-vien")]
    public async Task<ActionResult<IReadOnlyList<ThanhVienNhomDto>>> LayThanhVienNhom(
        Guid id,
        CancellationToken cancellationToken) =>
        Ok(await nhanTinService.BLLayThanhVienNhomAsync(id, cancellationToken));

    [HttpPost("hoi-thoai/mo/{nguoiNhanId:guid}")]
    public async Task<ActionResult<CuocTroChuyenDto>> MoHoiThoai(
        Guid nguoiNhanId,
        CancellationToken cancellationToken) =>
        Ok(await nhanTinService.BLMoHoiThoaiVoiNguoiAsync(nguoiNhanId, cancellationToken));

    [HttpGet("hoi-thoai/{id:guid}/tin-nhan")]
    public async Task<ActionResult<IReadOnlyList<TinNhanDto>>> LayTinNhan(
        Guid id,
        [FromQuery] int limit = 0,
        [FromQuery] long? truoc_thu_tu = null,
        CancellationToken cancellationToken = default) =>
        Ok(await nhanTinService.BLLayTinNhanAsync(id, limit, truoc_thu_tu, cancellationToken));

    [HttpGet("hoi-thoai/{id:guid}/tep-tin")]
    public async Task<ActionResult<IReadOnlyList<TinNhanDto>>> LayTepTin(
        Guid id,
        [FromQuery] int limit = 0,
        [FromQuery] long? truoc_thu_tu = null,
        CancellationToken cancellationToken = default) =>
        Ok(await nhanTinService.BLLayTepTinAsync(id, limit, truoc_thu_tu, cancellationToken));

    [HttpGet("hoi-thoai/{id:guid}/thay-doi")]
    public async Task<ActionResult<ThayDoiTinNhanDto>> TaiBu(
        Guid id,
        [FromQuery] long sau = 0,
        [FromQuery] int gioi_han = 0,
        CancellationToken cancellationToken = default) =>
        Ok(await nhanTinService.BLTaiBuTinNhanAsync(id, sau, gioi_han, cancellationToken));

    [HttpPost("gui")]
    public async Task<ActionResult<TinNhanDto>> GuiTinNhan(
        [FromBody] GuiTinNhanDto dto,
        CancellationToken cancellationToken) =>
        Ok(await nhanTinService.BLGuiTinNhanAsync(dto, cancellationToken));

    [HttpPost("{id:guid}/thu-hoi")]
    public async Task<ActionResult<TinNhanDto>> ThuHoi(
        Guid id,
        CancellationToken cancellationToken) =>
        Ok(await nhanTinService.BLThuHoiTinNhanAsync(id, cancellationToken));

    [HttpPost("{id:guid}/cam-xuc")]
    public async Task<ActionResult<TinNhanDto>> ThaCamXuc(
        Guid id,
        [FromBody] ThaCamXucDto dto,
        CancellationToken cancellationToken) =>
        Ok(await nhanTinService.BLThaCamXucAsync(id, dto, cancellationToken));

    [HttpPost("hoi-thoai/{id:guid}/chap-nhan")]
    public async Task<ActionResult<CuocTroChuyenDto>> ChapNhan(
        Guid id,
        CancellationToken cancellationToken) =>
        Ok(await nhanTinService.BLChapNhanHoiThoaiAsync(id, cancellationToken));

    [HttpPost("hoi-thoai/{id:guid}/tu-choi")]
    public async Task<ActionResult<CuocTroChuyenDto>> TuChoi(
        Guid id,
        CancellationToken cancellationToken) =>
        Ok(await nhanTinService.BLTuChoiHoiThoaiAsync(id, cancellationToken));

    [HttpPost("hoi-thoai/{id:guid}/tat-thong-bao")]
    public async Task<IActionResult> TatThongBao(Guid id, CancellationToken cancellationToken)
    {
        await nhanTinService.BLDatTatThongBaoAsync(id, true, cancellationToken);
        return NoContent();
    }

    [HttpPost("hoi-thoai/{id:guid}/bat-thong-bao")]
    public async Task<IActionResult> BatThongBao(Guid id, CancellationToken cancellationToken)
    {
        await nhanTinService.BLDatTatThongBaoAsync(id, false, cancellationToken);
        return NoContent();
    }

    [HttpPost("hoi-thoai/{id:guid}/da-doc")]
    public async Task<IActionResult> DanhDauDaDoc(
        Guid id,
        CancellationToken cancellationToken)
    {
        await nhanTinService.BLDanhDauDaDocAsync(id, cancellationToken);
        return NoContent();
    }
}
