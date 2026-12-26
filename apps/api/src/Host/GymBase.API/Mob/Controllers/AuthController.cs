using GymBase.API.Controllers;
using GymBase.Base.Auth;
using GymBase.Base.Hosting.Auth;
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

    protected override KetQuaDangNhapDto TaoKetQua(KetQuaDangNhapDto ketQua) => ketQua;
}
