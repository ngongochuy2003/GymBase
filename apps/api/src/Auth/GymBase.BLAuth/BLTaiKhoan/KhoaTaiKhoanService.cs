using FluentValidation;
using GymBase.Base.Auth;
using GymBase.Base.Crud;
using GymBase.Base.Entities;
using GymBase.Base.Exceptions;
using GymBase.Base.Validation;
using GymBase.BLAuth.BLXacThuc;
using GymBase.DLAuth.Contract.DLKhangCao;
using GymBase.DLAuth.Contract.DLPhienDangNhap;
using GymBase.DLAuth.Contract.DLTaiKhoan;
using GymBase.Entities.Auth;
using GymBase.ModuleContracts.QuanTri;

namespace GymBase.BLAuth.BLTaiKhoan;

/// <summary>Khóa và mở khóa tài khoản. Đây là cách ngừng một tài khoản; không xóa hẳn vì dữ liệu tập luyện và nhật ký còn trỏ tới.</summary>
public sealed class KhoaTaiKhoanService(
    ITaiKhoanRepository users,
    IPhienDangNhapRepository sessions,
    PhienHieuLucCache sessionCache,
    ICurrentUser currentUser,
    TimeProvider timeProvider,
    INhatKyQuanTri nhatKy,
    IGiaoDich giaoDich,
    IValidator<KhoaTaiKhoanDto> validator,
    IKhangCaoRepository khangCaos)
{
    private const string LoaiNhatKy = "tai_khoan";

    /// <summary>Khóa và thu hồi mọi phiên: người dùng bị đẩy ra ngay ở request kế tiếp.</summary>
    /// <exception cref="BusinessRuleException"><see cref="AuthErrorCodes.UserSelfLockout"/>: tự khóa chính mình.</exception>
    public async Task<TaiKhoanDto> BLKhoaAsync(Guid id, KhoaTaiKhoanDto dto, CancellationToken cancellationToken)
    {
        await validator.ValidateOrThrowAsync(dto, cancellationToken);
        if (id == currentUser.UserId)
        {
            throw new BusinessRuleException("Không thể tự khóa chính mình.", AuthErrorCodes.UserSelfLockout);
        }

        var now = timeProvider.GetUtcNow().UtcDateTime;
        var lyDo = dto.ly_do.Trim();
        var user = await LayAsync(id, cancellationToken);
        user.dang_hoat_dong = false;
        user.ly_do_khoa = lyDo;
        user.ngay_khoa = now;

        await giaoDich.ExecuteAsync(
            async ct =>
            {
                await LuuAsync(user, now, ct);
                await sessions.DLRevokeAllOfUserAsync(id, null, now, ct);
                await nhatKy.BLGhiAsync(new MucNhatKy(LoaiNhatKy, id, "khoa", Sau: new { ly_do = lyDo }), ct);
            },
            cancellationToken);
        sessionCache.InvalidateUser(id);
        return TaiKhoanMapper.ToDto(user);
    }

    public async Task<TaiKhoanDto> BLMoKhoaAsync(Guid id, CancellationToken cancellationToken)
    {
        var user = await LayAsync(id, cancellationToken);
        if (user.dang_hoat_dong)
        {
            return TaiKhoanMapper.ToDto(user);
        }

        var lyDoCu = user.ly_do_khoa;
        user.dang_hoat_dong = true;
        user.ly_do_khoa = null;
        user.ngay_khoa = null;

        await giaoDich.ExecuteAsync(
            async ct =>
            {
                var luc = timeProvider.GetUtcNow().UtcDateTime;
                await LuuAsync(user, luc, ct);
                await khangCaos.DLCloseChoDuyetAsync(id, currentUser.UserId, luc, ct);
                await nhatKy.BLGhiAsync(new MucNhatKy(LoaiNhatKy, id, "mo_khoa", Truoc: new { ly_do = lyDoCu }), ct);
            },
            cancellationToken);
        return TaiKhoanMapper.ToDto(user);
    }

    private async Task<tai_khoan> LayAsync(Guid id, CancellationToken cancellationToken) =>
        await users.DLGetByIdAsync(id, cancellationToken) is { ngay_xoa: null } user
            ? user
            : throw new NotFoundException("Không tìm thấy người dùng hoặc tài khoản đã bị xóa.");

    private async Task LuuAsync(tai_khoan user, DateTime now, CancellationToken cancellationToken)
    {
        user.MarkUpdated(currentUser.UserName, now);
        if (!await users.DLUpdateAsync(user, cancellationToken))
        {
            throw new NotFoundException("Không tìm thấy người dùng.");
        }
    }
}
