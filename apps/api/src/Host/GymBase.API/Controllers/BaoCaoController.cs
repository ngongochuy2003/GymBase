using System.Security.Claims;
using GymBase.Base.Auth;
using GymBase.Base.Exceptions;
using GymBase.Base.Hosting;
using GymBase.BLBiz.BLBaoCao;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Controllers;

/// <summary>Đầu API quản trị xử lý báo cáo vi phạm chờ sẵn cho Admin Web: <c>/api/v1/web/bao-cao</c>, chỉ Admin.</summary>
[Authorize(Roles = AppRoles.Admin)]
[Route("bao-cao")]
public sealed class BaoCaoController(BaoCaoService baoCaoService) : BaseApiController
{
    private Guid AdminId =>
        Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub"), out var id)
            ? id
            : throw new UnauthorizedException();

    /// <summary>Danh sách báo cáo vi phạm cho Admin (ưu tiên báo cáo nghiêm trọng lên đầu).</summary>
    [HttpGet]
    public async Task<ActionResult<DanhSachBaoCaoAdminDto>> LayDanhSach(
        [FromQuery(Name = "trang_thai")] string? trangThai,
        [FromQuery(Name = "loai_doi_tuong")] string? loaiDoiTuong,
        [FromQuery(Name = "chi_nghiem_trong")] bool? chiNghiemTrong,
        [FromQuery] int page = 1,
        [FromQuery(Name = "page_size")] int pageSize = 20,
        CancellationToken ct = default) =>
        Ok(await baoCaoService.BLLayDanhSachAdminAsync(trangThai, loaiDoiTuong, chiNghiemTrong, page, pageSize, ct));

    /// <summary>Admin xử lý báo cáo (có tùy chọn ẩn khẩn cấp đối tượng vi phạm).</summary>
    [HttpPost("{id:guid}/xu-ly")]
    public async Task<ActionResult<BaoCaoDto>> XuLy(
        Guid id, [FromBody] XuLyBaoCaoRequestDto request, CancellationToken ct) =>
        Ok(await baoCaoService.BLXuLyAdminAsync(AdminId, id, request, ct));
}
