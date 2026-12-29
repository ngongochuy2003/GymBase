using GymBase.Base.Auth;
using GymBase.Base.Hosting;
using GymBase.BLAuth.BLTaiKhoan;
using GymBase.BLAuth.BLXacThuc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Controllers;

/// <summary>
/// API quản lý người dùng cho web (trang quản trị): /api/v1/web/users, chỉ Admin. Danh sách, xem, thêm, sửa lấy từ
/// <see cref="BaseCrudController{TDto,TCreateDto,TUpdateDto}"/>. Không có <c>DELETE</c>: muốn ngừng tài khoản thì khóa; chỉ xóa
/// (<c>POST {id}/xoa</c>) khi chính người dùng yêu cầu, dòng tài khoản được ẩn danh chứ không mất.
/// </summary>
[Authorize(Roles = AppRoles.Admin)]
public sealed class UsersController(
    TaiKhoanService userService,
    MatKhauService passwordService,
    KhoaTaiKhoanService khoaService,
    PhienQuanTriService phienService,
    HaiLopService haiLopService,
    XoaTaiKhoanService xoaService)
    : BaseCrudController<TaiKhoanDto, TaiKhoanCreateDto, TaiKhoanUpdateDto>(userService)
{
    [NonAction]
    public override Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken) => base.Delete(id, cancellationToken);

    /// <summary>Đặt lại mật khẩu cho người dùng; mọi phiên của người đó bị thu hồi.</summary>
    [HttpPost("{id:guid}/reset-password")]
    public async Task<IActionResult> ResetPassword(Guid id, DatLaiMatKhauDto dto, CancellationToken cancellationToken)
    {
        await passwordService.BLDatLaiMatKhauAsync(id, dto, cancellationToken);
        return NoContent();
    }

    /// <summary>Khóa tài khoản kèm lý do; mọi phiên bị thu hồi ngay.</summary>
    [HttpPost("{id:guid}/khoa")]
    public async Task<IActionResult> Khoa(Guid id, KhoaTaiKhoanDto dto, CancellationToken cancellationToken)
    {
        await khoaService.BLKhoaAsync(id, dto, cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/mo-khoa")]
    public async Task<IActionResult> MoKhoa(Guid id, CancellationToken cancellationToken)
    {
        await khoaService.BLMoKhoaAsync(id, cancellationToken);
        return NoContent();
    }

    /// <summary>Xóa vĩnh viễn theo yêu cầu người dùng gửi qua email. Không hoàn tác được.</summary>
    [HttpPost("{id:guid}/xoa")]
    public async Task<IActionResult> Xoa(Guid id, CancellationToken cancellationToken)
    {
        await xoaService.BLAdminXoaAsync(id, cancellationToken);
        return NoContent();
    }

    /// <summary>Các phiên đăng nhập còn hiệu lực.</summary>
    [HttpGet("{id:guid}/phien")]
    public async Task<ActionResult<IReadOnlyList<PhienQuanTriDto>>> LayPhien(Guid id, CancellationToken cancellationToken) =>
        Ok(await phienService.BLLayPhienAsync(id, cancellationToken));

    [HttpPost("{id:guid}/phien/{phienId:guid}/thu-hoi")]
    public async Task<IActionResult> ThuHoiPhien(Guid id, Guid phienId, CancellationToken cancellationToken)
    {
        await phienService.BLThuHoiAsync(id, phienId, cancellationToken);
        return NoContent();
    }

    /// <summary>Đăng xuất tài khoản khỏi mọi thiết bị.</summary>
    [HttpPost("{id:guid}/thu-hoi-phien")]
    public async Task<IActionResult> ThuHoiTatCaPhien(Guid id, CancellationToken cancellationToken)
    {
        await phienService.BLThuHoiTatCaAsync(id, cancellationToken);
        return NoContent();
    }

    /// <summary>Gỡ đăng nhập hai lớp cho Admin khác bị mất thiết bị xác thực.</summary>
    [HttpPost("{id:guid}/tat-hai-lop")]
    public async Task<IActionResult> TatHaiLop(Guid id, CancellationToken cancellationToken)
    {
        await haiLopService.BLGoChoTaiKhoanAsync(id, cancellationToken);
        return NoContent();
    }
}
