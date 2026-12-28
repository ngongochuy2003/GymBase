using GymBase.Base.Hosting;
using GymBase.Base.Paging;
using GymBase.BLBiz.BaiViet;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Mob.Controllers;

/// <summary>
/// API bài viết mạng xã hội cho mobile: <c>/api/v1/mob/baiviet</c>.
/// Yêu cầu người dùng đăng nhập; dữ liệu bài viết và tương tác được gắn với tài khoản trong JWT.
/// </summary>
[Authorize]
public sealed class BaiVietController(BaiVietService baiVietService)
    : BaseCrudController<BaiVietDto, BaiVietCreateDto, BaiVietUpdateDto>(baiVietService)
{
    /// <summary>
    /// Bảng tin theo tab (<c>for-you</c>, <c>trending</c>, <c>workout</c>, <c>knowledge</c>), tải theo con trỏ: gửi lại
    /// <c>meta.cursor</c> để lấy đoạn sau.
    /// </summary>
    [HttpGet("feed")]
    public async Task<ActionResult<CursorResult<BaiVietDto>>> GetFeed(
        [FromQuery] string? tab,
        [FromQuery] string? cursor,
        [FromQuery(Name = "page_size")] int pageSize = 10,
        CancellationToken cancellationToken = default) =>
        Ok(await baiVietService.BLGetFeedCursorAsync(tab, cursor, pageSize, cancellationToken));

    /// <summary>Lấy danh sách bài viết đã đăng của một tài khoản (hồ sơ cá nhân).</summary>
    [HttpGet("cua-tai-khoan/{taiKhoanId:guid}")]
    public async Task<ActionResult<IReadOnlyList<BaiVietDto>>> GetByTacGia(
        Guid taiKhoanId,
        [FromQuery] int limit = 20,
        CancellationToken cancellationToken = default) =>
        Ok(await baiVietService.BLGetByTacGiaAsync(taiKhoanId, limit, cancellationToken));

    /// <summary>Bài đã lưu, mới lưu trước; gửi lại <c>meta.cursor</c> để lấy đoạn sau.</summary>
    [HttpGet("da-luu")]
    public async Task<ActionResult<CursorResult<BaiVietDto>>> GetSaved(
        [FromQuery] string? cursor,
        [FromQuery(Name = "page_size")] int pageSize = 10,
        CancellationToken cancellationToken = default) =>
        Ok(await baiVietService.BLGetSavedAsync(cursor, pageSize, cancellationToken));

    /// <summary>Lưu bài viết.</summary>
    [HttpPost("{id:guid}/luu")]
    public async Task<ActionResult<KetQuaLuuBaiVietDto>> Save(Guid id, CancellationToken cancellationToken) =>
        Ok(await baiVietService.BLSetSavedAsync(id, true, cancellationToken));

    /// <summary>Bỏ lưu bài viết.</summary>
    [HttpDelete("{id:guid}/luu")]
    public async Task<ActionResult<KetQuaLuuBaiVietDto>> Unsave(Guid id, CancellationToken cancellationToken) =>
        Ok(await baiVietService.BLSetSavedAsync(id, false, cancellationToken));

    /// <summary>Bật/tắt lượt thích trên bài viết.</summary>
    [HttpPost("{id:guid}/thich")]
    public async Task<ActionResult<KetQuaThichBaiVietDto>> ToggleLike(Guid id, CancellationToken cancellationToken) =>
        Ok(await baiVietService.BLToggleLikeAsync(id, cancellationToken));

    /// <summary>Lấy danh sách bình luận của bài viết.</summary>
    [HttpGet("{id:guid}/binh-luan")]
    public async Task<ActionResult<IReadOnlyList<BinhLuanDto>>> GetComments(Guid id, CancellationToken cancellationToken) =>
        Ok(await baiVietService.BLGetCommentsAsync(id, cancellationToken));

    /// <summary>Thêm bình luận mới vào bài viết.</summary>
    [HttpPost("{id:guid}/binh-luan")]
    public async Task<ActionResult<BinhLuanDto>> AddComment(
        Guid id,
        [FromBody] BinhLuanCreateDto dto,
        CancellationToken cancellationToken) =>
        Ok(await baiVietService.BLAddCommentAsync(id, dto, cancellationToken));
}
