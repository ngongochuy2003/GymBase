using GymBase.Base.Auth;
using GymBase.Base.Hosting;
using GymBase.BLDI.BLDanhMuc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Controllers;

/// <summary>
/// Quản lý danh mục: <c>/api/v1/web/danh-muc</c>, chỉ Admin. Có danh sách, xem, thêm, sửa; không có xóa vì hồ sơ đang trỏ tới,
/// thay bằng ngừng dùng (<c>dang_dung = false</c>). Lọc theo loại: <c>?filter=ma_dinh_danh:eq:khu_vuc</c>.
/// </summary>
[Authorize(Roles = AppRoles.Admin)]
[Route("danh-muc")]
public sealed class DanhMucController(DanhMucQuanTriService danhMucService)
    : BaseCrudController<DanhMucQuanTriDto, DanhMucCreateDto, DanhMucUpdateDto>(danhMucService)
{
    /// <summary>Các loại danh mục và số mục của từng loại.</summary>
    [HttpGet("loai")]
    public async Task<ActionResult<IReadOnlyList<LoaiDanhMucDto>>> LayLoai(CancellationToken ct) =>
        Ok(await danhMucService.BLLayLoaiAsync(ct));

    [NonAction]
    public override Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken) => base.Delete(id, cancellationToken);
}
