using GymBase.Base.Auth;
using GymBase.Base.Hosting;
using GymBase.BLBiz.BLTongQuan;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Controllers;

/// <summary>Số liệu trang tổng quan: <c>/api/v1/web/tong-quan</c>, chỉ Admin.</summary>
[Authorize(Roles = AppRoles.Admin)]
[Route("tong-quan")]
public sealed class TongQuanController(TongQuanService tongQuanService) : BaseApiController
{
    /// <summary>Toàn bộ số liệu của kỳ <paramref name="soNgay"/> ngày gần nhất, tính cả hôm nay.</summary>
    [HttpGet]
    public async Task<ActionResult<TongQuanDto>> LayTongQuan(
        [FromQuery(Name = "so_ngay")] int soNgay = TongQuanService.SoNgayMacDinh, CancellationToken ct = default) =>
        Ok(await tongQuanService.BLLayTongQuanAsync(soNgay, ct));

    /// <summary>Số việc đang chờ, cho con số cạnh từng mục menu.</summary>
    [HttpGet("viec-cho")]
    public async Task<ActionResult<ViecChoDto>> LayViecCho(CancellationToken ct) =>
        Ok(await tongQuanService.BLLayViecChoAsync(ct));
}
