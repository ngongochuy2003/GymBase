using GymBase.Base.Auth;
using GymBase.Base.Exceptions;
using GymBase.Base.Hosting;
using GymBase.Base.Hosting.Auth;
using GymBase.BLAuth.BLTaiKhoan;
using GymBase.BLAuth.BLXacThuc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace GymBase.API.Controllers;

/// <summary>
/// Các endpoint đăng nhập, dùng chung cho web và mobile; kênh do lớp con quyết định theo namespace. Hai kênh khác nhau ở
/// chỗ đặt refresh token (docs/api/xac-thuc.md, mục 4.1): lớp con tự làm <c>refresh</c> và <see cref="TaoKetQua"/>.
/// </summary>
/// <typeparam name="TKetQua">Body trả ra khi đăng nhập hoặc làm mới token.</typeparam>
public abstract class AuthControllerBase<TKetQua>(
    DangNhapService loginService, PhienService sessionService, MatKhauService passwordService, TaiKhoanHienTaiService meService,
    IQuyenHanProvider quyenHanProvider, ICurrentUser currentUser)
    : BaseApiController
{
    /// <summary>Đổi kết quả của service thành body của kênh.</summary>
    protected abstract TKetQua TaoKetQua(KetQuaDangNhapDto ketQua);

    /// <summary>Phần chung của <c>refresh</c>; mỗi kênh tự lấy refresh token từ body hoặc cookie.</summary>
    protected async Task<ActionResult<TKetQua>> LamMoiTokenAsync(string refreshToken, CancellationToken cancellationToken) =>
        Ok(TaoKetQua(await sessionService.BLLamMoiTokenAsync(new LamMoiTokenDto { refresh_token = refreshToken }, cancellationToken)));

    /// <summary>Đăng nhập; 401 nếu không thành công, không nói rõ lý do.</summary>
    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting(AuthenticationExtensions.AuthRateLimitPolicy)]
    public async Task<ActionResult<TKetQua>> Login(DangNhapDto dto, CancellationToken cancellationToken) =>
        Ok(TaoKetQua(await loginService.BLDangNhapAsync(dto, cancellationToken)));

    /// <summary>Người mới tự đăng ký bằng mật khẩu. 409 nếu email đã dùng.</summary>
    [HttpPost("register")]
    [AllowAnonymous]
    [EnableRateLimiting(AuthenticationExtensions.AuthRateLimitPolicy)]
    public async Task<ActionResult<TaiKhoanDto>> Register(DangKyDto dto, CancellationToken cancellationToken) =>
        Ok(await loginService.BLDangKyAsync(dto, cancellationToken));

    /// <summary>
    /// Đăng nhập hoặc đăng ký bằng Google bằng ID token; lần đầu thì tạo tài khoản (<c>is_dang_nhap_lan_dau = true</c>).
    /// 401 nếu token không hợp lệ, 409 nếu email đã thuộc tài khoản khác.
    /// </summary>
    [HttpPost("google")]
    [AllowAnonymous]
    [EnableRateLimiting(AuthenticationExtensions.AuthRateLimitPolicy)]
    public async Task<ActionResult<TKetQua>> Google(DangNhapGoogleDto dto, CancellationToken cancellationToken) =>
        Ok(TaoKetQua(await loginService.BLDangNhapGoogleAsync(dto, cancellationToken)));

    /// <summary>Đăng xuất khỏi phiên hiện tại.</summary>
    [HttpPost("logout")]
    public virtual async Task<IActionResult> Logout(CancellationToken cancellationToken)
    {
        await sessionService.BLDangXuatAsync(cancellationToken);
        return NoContent();
    }

    /// <summary>Thông tin của người đang đăng nhập.</summary>
    [HttpGet("me")]
    public async Task<ActionResult<TaiKhoanDto>> Me(CancellationToken cancellationToken) =>
        Ok(await meService.BLLayTaiKhoanHienTaiAsync(cancellationToken));

    /// <summary>Người dùng đã bấm một trong hai nút của màn onboarding; trả tài khoản với <c>is_dang_nhap_lan_dau = false</c>.</summary>
    [HttpPost("hoan-tat-dang-nhap-lan-dau")]
    public async Task<ActionResult<TaiKhoanDto>> HoanTatDangNhapLanDau(CancellationToken cancellationToken) =>
        Ok(await meService.BLHoanTatDangNhapLanDauAsync(cancellationToken));

    /// <summary>
    /// Quyền theo hồ sơ của người đang đăng nhập (nhóm, trạng thái xác minh PT, năng lực), tính từ database mỗi lần gọi.
    /// Client dùng để hiện hoặc ẩn chức năng; backend vẫn kiểm tra lại ở từng request.
    /// </summary>
    [HttpGet("quyen-han")]
    public async Task<ActionResult<QuyenHanDto>> QuyenHan(CancellationToken cancellationToken) =>
        Ok(await quyenHanProvider.BLLayQuyenHanAsync(currentUser.UserId ?? throw new UnauthorizedException(), cancellationToken));

    /// <summary>Đổi mật khẩu của chính mình; các phiên khác bị thu hồi.</summary>
    [HttpPost("change-password")]
    [EnableRateLimiting(AuthenticationExtensions.AuthRateLimitPolicy)]
    public async Task<IActionResult> ChangePassword(DoiMatKhauDto dto, CancellationToken cancellationToken)
    {
        await passwordService.BLDoiMatKhauAsync(dto, cancellationToken);
        return NoContent();
    }
}

/// <summary>
/// Đăng nhập cho web: /api/v1/web/auth. Refresh token nằm trong cookie <c>HttpOnly</c> (<see cref="RefreshTokenCookie"/>),
/// không bao giờ có trong body; vì cookie tự gửi theo request nên mọi request ghi phải đến từ origin cho phép.
/// </summary>
[RequireAllowedOrigin]
public sealed class AuthController(
    DangNhapService loginService, PhienService sessionService, MatKhauService passwordService, TaiKhoanHienTaiService meService,
    IQuyenHanProvider quyenHanProvider, ICurrentUser currentUser, RefreshTokenCookie refreshCookie)
    : AuthControllerBase<KetQuaDangNhapWebDto>(loginService, sessionService, passwordService, meService, quyenHanProvider, currentUser)
{
    /// <summary>
    /// Đổi refresh token trong cookie lấy access token mới; cookie được xoay vòng. 401 nếu không có cookie hoặc token hết hiệu
    /// lực. Khi 401 không xóa cookie: một tab khác có thể vừa xoay vòng xong và cookie mới của nó đang dùng được.
    /// </summary>
    [HttpPost("refresh")]
    [AllowAnonymous]
    [EnableRateLimiting(AuthenticationExtensions.AuthRateLimitPolicy)]
    public Task<ActionResult<KetQuaDangNhapWebDto>> Refresh(CancellationToken cancellationToken) =>
        LamMoiTokenAsync(refreshCookie.Read(Request) ?? throw new UnauthorizedException(), cancellationToken);

    /// <summary>Đăng xuất khỏi phiên hiện tại và xóa cookie.</summary>
    public override async Task<IActionResult> Logout(CancellationToken cancellationToken)
    {
        var result = await base.Logout(cancellationToken);
        refreshCookie.Delete(HttpContext);
        return result;
    }

    protected override KetQuaDangNhapWebDto TaoKetQua(KetQuaDangNhapDto ketQua)
    {
        refreshCookie.Write(HttpContext, ketQua.refresh_token, ketQua.refresh_het_han);
        return new KetQuaDangNhapWebDto(ketQua.access_token, ketQua.expires_in, ketQua.user);
    }
}
