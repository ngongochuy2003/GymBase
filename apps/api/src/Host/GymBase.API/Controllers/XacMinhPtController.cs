using GymBase.Base.Auth;
using GymBase.Base.Hosting;
using GymBase.Base.Paging;
using GymBase.BLBiz.BLXacMinhPt;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Controllers;

/// <summary>Duyệt hồ sơ PT: <c>/api/v1/web/xac-minh-pt</c>, chỉ Admin.</summary>
[Authorize(Roles = AppRoles.Admin)]
[Route("xac-minh-pt")]
public sealed class XacMinhPtController(XacMinhPtService xacMinhPtService) : BaseApiController
{
    /// <summary>Danh sách PT theo trạng thái (mặc định <c>cho_duyet</c>), ai chờ lâu nhất đứng trước; <c>search</c> tìm theo tên.</summary>
    [HttpGet]
    public async Task<ActionResult<PagingResult<PtXacMinhDto>>> LayDanhSach(
        [FromQuery(Name = "trang_thai")] string? trangThai, [FromQuery] PagingRequest trang, CancellationToken ct) =>
        Ok(await xacMinhPtService.BLLayDanhSachAsync(trangThai, trang, ct));

    [HttpGet("{taiKhoanId:guid}")]
    public async Task<ActionResult<PtXacMinhChiTietDto>> LayChiTiet(Guid taiKhoanId, CancellationToken ct) =>
        Ok(await xacMinhPtService.BLLayChiTietAsync(taiKhoanId, ct));

    [HttpPost("{taiKhoanId:guid}/duyet")]
    public async Task<ActionResult<PtXacMinhChiTietDto>> Duyet(Guid taiKhoanId, CancellationToken ct) =>
        Ok(await xacMinhPtService.BLDuyetAsync(taiKhoanId, ct));

    /// <summary>Từ chối kèm lý do; PT đọc được lý do và lưu lại hồ sơ để gửi duyệt lần nữa.</summary>
    [HttpPost("{taiKhoanId:guid}/tu-choi")]
    public async Task<ActionResult<PtXacMinhChiTietDto>> TuChoi(Guid taiKhoanId, LyDoXacMinhDto dto, CancellationToken ct) =>
        Ok(await xacMinhPtService.BLTuChoiAsync(taiKhoanId, dto, ct));

    /// <summary>Thu hồi xác minh đã cấp; lộ trình đang chạy không đổi.</summary>
    [HttpPost("{taiKhoanId:guid}/thu-hoi")]
    public async Task<ActionResult<PtXacMinhChiTietDto>> ThuHoi(Guid taiKhoanId, LyDoXacMinhDto dto, CancellationToken ct) =>
        Ok(await xacMinhPtService.BLThuHoiAsync(taiKhoanId, dto, ct));
}
