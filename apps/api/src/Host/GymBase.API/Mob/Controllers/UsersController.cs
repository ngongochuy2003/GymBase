using GymBase.Base.Auth;
using GymBase.Base.Hosting;
using GymBase.BLAuth.BLTaiKhoan;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Mob.Controllers;

/// <summary>
/// API quản lý người dùng trên kênh mobile: /api/v1/mob/users, chỉ Admin, dùng chung
/// <see cref="TaiKhoanService"/> với web. Không có xóa, thay bằng khóa trên web. Học viên và PT xem thông tin của mình qua /auth/me.
/// </summary>
[Authorize(Roles = AppRoles.Admin)]
public sealed class UsersController(TaiKhoanService userService)
    : BaseCrudController<TaiKhoanDto, TaiKhoanCreateDto, TaiKhoanUpdateDto>(userService)
{
    [NonAction]
    public override Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken) => base.Delete(id, cancellationToken);
}
