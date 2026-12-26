using GymBase.Base.Auth;
using GymBase.Base.Hosting;
using GymBase.Base.Paging;
using GymBase.BLBiz.BaiViet;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Controllers;

/// <summary>Quản lý bài viết và bình luận, gồm cả nội dung đã ẩn: <c>/api/v1/web/quan-ly-bai-viet</c>, chỉ Admin.</summary>
[Authorize(Roles = AppRoles.Admin)]
[Route("quan-ly-bai-viet")]
public sealed class QuanLyBaiVietController(BaiVietQuanTriService baiVietService) : BaseApiController
{
    [HttpGet]
    public async Task<ActionResult<PagingResult<BaiVietQuanTriDto>>> LayDanhSach(
        [FromQuery(Name = "trang_thai")] string? trangThai,
        [FromQuery(Name = "tac_gia_id")] Guid? tacGiaId,
        [FromQuery] PagingRequest trang,
        CancellationToken ct) =>
        Ok(await baiVietService.BLLayDanhSachAsync(trangThai, tacGiaId, trang, ct));

    [HttpPost("{id:guid}/an")]
    public async Task<IActionResult> An(Guid id, AnNoiDungDto dto, CancellationToken ct)
    {
        await baiVietService.BLAnBaiVietAsync(id, dto, ct);
        return NoContent();
    }

    [HttpPost("{id:guid}/hien")]
    public async Task<IActionResult> Hien(Guid id, CancellationToken ct)
    {
        await baiVietService.BLHienBaiVietAsync(id, ct);
        return NoContent();
    }

    /// <summary>Bình luận mới nhất trước; bỏ trống <paramref name="baiVietId"/> thì lấy của mọi bài.</summary>
    [HttpGet("binh-luan")]
    public async Task<ActionResult<PagingResult<BinhLuanQuanTriDto>>> LayBinhLuan(
        [FromQuery(Name = "bai_viet_id")] Guid? baiVietId,
        [FromQuery(Name = "dang_hien")] bool? dangHien,
        [FromQuery] PagingRequest trang,
        CancellationToken ct) =>
        Ok(await baiVietService.BLLayBinhLuanAsync(baiVietId, dangHien, trang, ct));

    [HttpPost("binh-luan/{id:guid}/an")]
    public async Task<IActionResult> AnBinhLuan(Guid id, AnNoiDungDto dto, CancellationToken ct)
    {
        await baiVietService.BLAnBinhLuanAsync(id, dto, ct);
        return NoContent();
    }

    [HttpPost("binh-luan/{id:guid}/hien")]
    public async Task<IActionResult> HienBinhLuan(Guid id, CancellationToken ct)
    {
        await baiVietService.BLHienBinhLuanAsync(id, ct);
        return NoContent();
    }
}
