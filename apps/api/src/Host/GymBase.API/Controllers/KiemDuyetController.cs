using System.Security.Claims;
using GymBase.Base.Auth;
using GymBase.Base.Exceptions;
using GymBase.Base.Hosting;
using GymBase.BLFile.BLKiemDuyet;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Controllers;

/// <summary>
/// Đầu API quản trị kiểm duyệt ảnh &amp; video chờ sẵn cho Admin Web: <c>/api/v1/web/kiem-duyet</c>, chỉ vai trò Admin.
/// </summary>
[Authorize(Roles = AppRoles.Admin)]
[Route("kiem-duyet")]
public sealed class KiemDuyetController(IKiemDuyetService kiemDuyetService) : BaseApiController
{
    private Guid AdminId =>
        Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub"), out var id)
            ? id
            : throw new UnauthorizedException();

    /// <summary>Hàng chờ kiểm duyệt ưu tiên (điểm AI cao / khiếu nại mở lên đầu).</summary>
    [HttpGet("hang-cho")]
    public async Task<ActionResult<HangChoKiemDuyetResultDto>> LayHangCho(
        [FromQuery(Name = "loai_media")] string? loaiMedia,
        [FromQuery(Name = "pham_vi")] string? phamVi,
        [FromQuery(Name = "trang_thai")] string? trangThai,
        [FromQuery] int page = 1,
        [FromQuery(Name = "page_size")] int pageSize = 20,
        CancellationToken ct = default) =>
        Ok(await kiemDuyetService.BLLayHangChoAsync(new HangChoKiemDuyetQueryDto(loaiMedia, phamVi, trangThai, page, pageSize), ct));

    /// <summary>Chi tiết một tệp cần duyệt kèm lịch sử điểm AI, mốc video bị gắn cờ và URL xem trước ngắn hạn.</summary>
    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ChiTietKiemDuyetAdminDto>> LayChiTiet(Guid id, CancellationToken ct) =>
        Ok(await kiemDuyetService.BLLayChiTietChoAdminAsync(AdminId, id, ct));

    /// <summary>Admin ra quyết định: APPROVE / REJECT / HIDE / RESTORE.</summary>
    [HttpPost("{id:guid}/quyet-dinh")]
    public async Task<ActionResult<TrangThaiKiemDuyetDto>> QuyetDinh(
        Guid id, [FromBody] QuyetDinhKiemDuyetRequestDto request, CancellationToken ct) =>
        Ok(await kiemDuyetService.BLQuyetDinhAdminAsync(AdminId, id, request, ct));

    /// <summary>Thống kê nhanh hiệu quả kiểm duyệt và độ sâu hàng đợi.</summary>
    [HttpGet("thong-ke")]
    public async Task<ActionResult<ThongKeKiemDuyetDto>> LayThongKe(CancellationToken ct) =>
        Ok(await kiemDuyetService.BLLayThongKeAsync(ct));
}
