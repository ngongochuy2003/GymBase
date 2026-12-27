using GymBase.Base.Hosting;
using GymBase.BLBiz.BLKetNoi;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Mob.Controllers;

/// <summary>
/// Quản lý kết bạn, theo dõi, chặn tài khoản và danh sách kết nối: <c>/api/v1/mob/ket-noi</c>.
/// </summary>
[Authorize]
[Route("ket-noi")]
public sealed class KetNoiController(KetNoiService ketNoiService) : BaseApiController
{
    [HttpGet("tong-quan")]
    public async Task<ActionResult<TongQuanKetNoiDto>> LayTongQuan(
        [FromQuery] Guid? tai_khoan_id,
        CancellationToken cancellationToken) =>
        Ok(await ketNoiService.BLXemTongQuanAsync(tai_khoan_id, cancellationToken));

    [HttpGet("trang-thai/{taiKhoanId:guid}")]
    public async Task<ActionResult<TrangThaiKetNoiDto>> LayTrangThai(
        Guid taiKhoanId,
        CancellationToken cancellationToken) =>
        Ok(await ketNoiService.BLXemTrangThaiAsync(taiKhoanId, cancellationToken));

    [HttpGet("ban-be")]
    public async Task<ActionResult<IReadOnlyList<NguoiKetNoiDto>>> LayBanBe(
        [FromQuery] Guid? tai_khoan_id,
        [FromQuery] string? vai_tro,
        [FromQuery] string? search,
        CancellationToken cancellationToken) =>
        Ok(await ketNoiService.BLLayDanhSachBanBeAsync(tai_khoan_id, vai_tro, search, cancellationToken));

    [HttpGet("dang-theo-doi")]
    public async Task<ActionResult<IReadOnlyList<NguoiKetNoiDto>>> LayDangTheoDoi(
        [FromQuery] Guid? tai_khoan_id,
        [FromQuery] string? vai_tro,
        [FromQuery] string? search,
        CancellationToken cancellationToken) =>
        Ok(await ketNoiService.BLLayDanhSachDangTheoDoiAsync(tai_khoan_id, vai_tro, search, cancellationToken));

    [HttpGet("nguoi-theo-doi")]
    public async Task<ActionResult<IReadOnlyList<NguoiKetNoiDto>>> LayNguoiTheoDoi(
        [FromQuery] Guid? tai_khoan_id,
        [FromQuery] string? vai_tro,
        [FromQuery] string? search,
        CancellationToken cancellationToken) =>
        Ok(await ketNoiService.BLLayDanhSachNguoiTheoDoiAsync(tai_khoan_id, vai_tro, search, cancellationToken));

    [HttpGet("loi-moi-nhan")]
    public async Task<ActionResult<IReadOnlyList<NguoiKetNoiDto>>> LayLoiMoiNhan(CancellationToken cancellationToken) =>
        Ok(await ketNoiService.BLLayLoiMoiNhanAsync(cancellationToken));

    [HttpGet("loi-moi-da-gui")]
    public async Task<ActionResult<IReadOnlyList<NguoiKetNoiDto>>> LayLoiMoiDaGui(CancellationToken cancellationToken) =>
        Ok(await ketNoiService.BLLayLoiMoiDaGuiAsync(cancellationToken));

    [HttpPost("ket-ban/{nguoiNhanId:guid}")]
    public async Task<ActionResult<TrangThaiKetNoiDto>> GuiLoiMoi(
        Guid nguoiNhanId,
        CancellationToken cancellationToken) =>
        Ok(await ketNoiService.BLGuiLoiMoiKetBanAsync(nguoiNhanId, cancellationToken));

    [HttpPost("loi-moi/{loiMoiId:guid}/chap-nhan")]
    public async Task<ActionResult<TrangThaiKetNoiDto>> ChapNhan(
        Guid loiMoiId,
        CancellationToken cancellationToken) =>
        Ok(await ketNoiService.BLChapNhanKetBanAsync(loiMoiId, cancellationToken));

    [HttpPost("loi-moi/{loiMoiId:guid}/tu-choi")]
    public async Task<ActionResult<TrangThaiKetNoiDto>> TuChoi(
        Guid loiMoiId,
        CancellationToken cancellationToken) =>
        Ok(await ketNoiService.BLTuChoiKetBanAsync(loiMoiId, cancellationToken));

    [HttpDelete("loi-moi/{loiMoiId:guid}")]
    public async Task<ActionResult<TrangThaiKetNoiDto>> HuyLoiMoi(
        Guid loiMoiId,
        CancellationToken cancellationToken) =>
        Ok(await ketNoiService.BLHuyLoiMoiKetBanAsync(loiMoiId, cancellationToken));

    [HttpDelete("ban-be/{doiPhuongId:guid}")]
    public async Task<ActionResult<TrangThaiKetNoiDto>> HuyKetBan(
        Guid doiPhuongId,
        CancellationToken cancellationToken) =>
        Ok(await ketNoiService.BLHuyKetBanAsync(doiPhuongId, cancellationToken));

    [HttpPost("theo-doi/{mucTieuId:guid}")]
    public async Task<ActionResult<TrangThaiKetNoiDto>> TheoDoi(
        Guid mucTieuId,
        CancellationToken cancellationToken) =>
        Ok(await ketNoiService.BLTheoDoiAsync(mucTieuId, cancellationToken));

    [HttpDelete("theo-doi/{mucTieuId:guid}")]
    public async Task<ActionResult<TrangThaiKetNoiDto>> BoTheoDoi(
        Guid mucTieuId,
        CancellationToken cancellationToken) =>
        Ok(await ketNoiService.BLBoTheoDoiAsync(mucTieuId, cancellationToken));

    [HttpGet("chan")]
    public async Task<ActionResult<IReadOnlyList<NguoiDaChanDto>>> LayDaChan(CancellationToken cancellationToken) =>
        Ok(await ketNoiService.BLLayDanhSachDaChanAsync(cancellationToken));

    [HttpPost("chan/{mucTieuId:guid}")]
    public async Task<ActionResult<TrangThaiKetNoiDto>> Chan(
        Guid mucTieuId,
        CancellationToken cancellationToken) =>
        Ok(await ketNoiService.BLChanTaiKhoanAsync(mucTieuId, cancellationToken));

    [HttpDelete("chan/{mucTieuId:guid}")]
    public async Task<ActionResult<TrangThaiKetNoiDto>> BoChan(
        Guid mucTieuId,
        CancellationToken cancellationToken) =>
        Ok(await ketNoiService.BLBoChanTaiKhoanAsync(mucTieuId, cancellationToken));
}
