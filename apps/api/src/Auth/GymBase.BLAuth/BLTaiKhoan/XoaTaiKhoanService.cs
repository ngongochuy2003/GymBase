using GymBase.Base.Auth;
using GymBase.Base.Crud;
using GymBase.Base.Entities;
using GymBase.Base.Exceptions;
using GymBase.BLAuth.BLXacThuc;
using GymBase.DLAuth.Contract.DLDangNhapNgoai;
using GymBase.DLAuth.Contract.DLKhangCao;
using GymBase.DLAuth.Contract.DLPhienDangNhap;
using GymBase.DLAuth.Contract.DLTaiKhoan;
using GymBase.Entities.Auth;
using GymBase.ModuleContracts.QuanTri;
using GymBase.ModuleContracts.TaiKhoan;
using GymBase.ModuleContracts.TepTin;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Logging;

namespace GymBase.BLAuth.BLTaiKhoan;

/// <summary>
/// Xóa vĩnh viễn một tài khoản: người dùng tự xóa trên app, hoặc Admin xóa theo yêu cầu gửi qua email. Dòng <c>tai_khoan</c>
/// được ẩn danh chứ không xóa, vì tin nhắn, nhật ký và báo cáo còn trỏ tới; email được giải phóng nên đăng ký lại được.
/// </summary>
public sealed class XoaTaiKhoanService(
    ITaiKhoanRepository users,
    IPhienDangNhapRepository sessions,
    IDangNhapNgoaiRepository externalLogins,
    PhienHieuLucCache sessionCache,
    MatKhauVerifier passwordVerifier,
    IDuLieuTaiKhoan duLieu,
    ITepTaiKhoanDaXoa tepTin,
    ICurrentUser currentUser,
    TimeProvider timeProvider,
    INhatKyQuanTri nhatKy,
    IGiaoDich giaoDich,
    ILogger<XoaTaiKhoanService> logger,
    IKhangCaoRepository khangCaos)
{
    public const string TenDaXoa = "Người dùng đã xóa";

    /// <summary>Chuỗi xác nhận của tài khoản không có mật khẩu.</summary>
    public const string ChuoiXacNhan = "XOA";

    public async Task<XacNhanXoaDto> BLGetCachXacNhanAsync(CancellationToken cancellationToken)
    {
        var user = await LayAsync(currentUser.UserId ?? throw new UnauthorizedException(), cancellationToken);
        return new XacNhanXoaDto(!string.IsNullOrEmpty(user.mat_khau_hash));
    }

    /// <exception cref="ValidationFailedException">Sai mật khẩu, hoặc tài khoản chỉ dùng Google mà chưa gõ xác nhận.</exception>
    /// <exception cref="BusinessRuleException"><see cref="AuthErrorCodes.UserAdminDelete"/>: tài khoản quản trị.</exception>
    public async Task BLXoaCuaToiAsync(XoaTaiKhoanDto dto, CancellationToken cancellationToken)
    {
        var user = await LayAsync(currentUser.UserId ?? throw new UnauthorizedException(), cancellationToken);
        if (!string.IsNullOrEmpty(user.mat_khau_hash))
        {
            if (string.IsNullOrEmpty(dto.mat_khau)
                || passwordVerifier.Verify(user, dto.mat_khau) == PasswordVerificationResult.Failed)
            {
                throw new ValidationFailedException(nameof(XoaTaiKhoanDto.mat_khau), "Mật khẩu không đúng.");
            }
        }
        else if (!string.Equals(dto.xac_nhan?.Trim(), ChuoiXacNhan, StringComparison.OrdinalIgnoreCase))
        {
            throw new ValidationFailedException(nameof(XoaTaiKhoanDto.xac_nhan), $"Hãy gõ {ChuoiXacNhan} để xác nhận.");
        }

        await XoaAsync(user, ghiNhatKy: false, cancellationToken);
    }

    /// <summary>Admin xóa theo yêu cầu của người dùng (trang pháp lý "Xóa tài khoản và dữ liệu").</summary>
    public async Task BLAdminXoaAsync(Guid id, CancellationToken cancellationToken) =>
        await XoaAsync(await LayAsync(id, cancellationToken), ghiNhatKy: true, cancellationToken);

    private async Task<tai_khoan> LayAsync(Guid id, CancellationToken cancellationToken) =>
        await users.DLGetByIdAsync(id, cancellationToken) is { ngay_xoa: null } user
            ? user
            : throw new NotFoundException("Không tìm thấy người dùng hoặc tài khoản đã bị xóa.");

    private async Task XoaAsync(tai_khoan user, bool ghiNhatKy, CancellationToken cancellationToken)
    {
        if (user.vai_tro == AppRoles.Admin)
        {
            throw new BusinessRuleException(
                "Không xóa được tài khoản quản trị. Đổi vai trò thành người dùng trước.", AuthErrorCodes.UserAdminDelete);
        }

        var id = user.Id;
        await duLieu.BLRoiLoTrinhAsync(id, cancellationToken);

        var now = timeProvider.GetUtcNow().UtcDateTime;
        await giaoDich.ExecuteAsync(
            async ct =>
            {
                await duLieu.BLXoaDuLieuAsync(id, ct);
                await externalLogins.DLDeleteOfUserAsync(id, ct);
                await sessions.DLDeleteAllOfUserAsync(id, ct);
                await khangCaos.DLDeleteAllOfUserAsync(id, ct);

                AnDanh(user, now);
                if (!await users.DLUpdateAsync(user, ct))
                {
                    throw new NotFoundException("Không tìm thấy người dùng.");
                }

                if (ghiNhatKy)
                {
                    await nhatKy.BLGhiAsync(new MucNhatKy("tai_khoan", id, "xoa"), ct);
                }
            },
            cancellationToken);
        sessionCache.InvalidateUser(id);

        try
        {
            await tepTin.BLDonTepTaiKhoanDaXoaAsync(CancellationToken.None);
        }
        catch (Exception ex)
        {
            // Tài khoản đã xóa xong; tệp còn sót được job dọn tệp thử lại.
            logger.LogError(ex, "Chưa xóa được tệp của tài khoản {TaiKhoanId}.", id);
        }
    }

    private void AnDanh(tai_khoan user, DateTime now)
    {
        user.ten_dang_nhap = null;
        user.ho_ten = TenDaXoa;
        user.email = null;
        user.so_dien_thoai = null;
        user.mat_khau_hash = null;
        user.dang_hoat_dong = false;
        user.ly_do_khoa = null;
        user.ngay_khoa = null;
        user.hai_lop_bat = false;
        user.hai_lop_bi_mat = null;
        user.hai_lop_buoc_cuoi = null;
        user.ngay_xoa = now;
        // Không ghi currentUser.UserName: khi tự xóa đó chính là email vừa xóa.
        user.MarkUpdated(null, now);
        user.nguoi_tao = null;
    }
}
