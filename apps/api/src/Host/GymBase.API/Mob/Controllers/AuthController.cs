using GymBase.API.Controllers;
using GymBase.Base.Auth;
using GymBase.Base.Hosting.Auth;
using GymBase.BLAuth.BLTaiKhoan;
using GymBase.BLAuth.BLXacThuc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace GymBase.API.Mob.Controllers;

/// <summary>Đăng nhập cho app mobile: /api/v1/mob/auth.</summary>
public sealed class AuthController(
    DangNhapService loginService, PhienService sessionService, MatKhauService passwordService, TaiKhoanHienTaiService meService,
    IQuyenHanProvider quyenHanProvider, ICurrentUser currentUser)
    : AuthControllerBase<KetQuaDangNhapDto>(loginService, sessionService, passwordService, meService, quyenHanProvider, currentUser)
{
    /// <summary>Đổi refresh token lấy cặp token mới; refresh token cũ không dùng lại được.</summary>
    [HttpPost("refresh")]
    [AllowAnonymous]
    [EnableRateLimiting(AuthenticationExtensions.AuthRateLimitPolicy)]
    public Task<ActionResult<KetQuaDangNhapDto>> Refresh(LamMoiTokenDto dto, CancellationToken cancellationToken) =>
        LamMoiTokenAsync(dto.refresh_token, cancellationToken);

    /// <summary>Màn xóa tài khoản hỏi trước: cần nhập mật khẩu hay gõ xác nhận.</summary>
    [HttpGet("xoa-tai-khoan")]
    public Task<XacNhanXoaDto> CachXacNhanXoa(
        [FromServices] XoaTaiKhoanService xoaTaiKhoan, CancellationToken cancellationToken) =>
        xoaTaiKhoan.BLGetCachXacNhanAsync(cancellationToken);

    /// <summary>
    /// Người dùng tự xóa tài khoản của mình ngay trong app (bắt buộc theo App Store và Google Play). Không hoàn tác được.
    /// </summary>
    [HttpPost("xoa-tai-khoan")]
    [EnableRateLimiting(AuthenticationExtensions.AuthRateLimitPolicy)]
    public async Task<IActionResult> XoaTaiKhoan(
        XoaTaiKhoanDto dto, [FromServices] XoaTaiKhoanService xoaTaiKhoan, CancellationToken cancellationToken)
    {
        await xoaTaiKhoan.BLXoaCuaToiAsync(dto, cancellationToken);
        return NoContent();
    }

    protected override KetQuaDangNhapDto TaoKetQua(KetQuaDangNhapDto ketQua) => ketQua;
}
