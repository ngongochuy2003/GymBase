using GymBase.ModuleContracts.QuanTri;
using GymBase.Base.Auth;
using GymBase.Base.Crud;
using GymBase.Base.Exceptions;
using FluentValidation;
using GymBase.BLAuth.BLXacThuc;
using GymBase.DLAuth.Contract.DLPhienDangNhap;
using GymBase.DLAuth.Contract.DLTaiKhoan;
using GymBase.Entities.Auth;
using Microsoft.AspNetCore.Identity;

namespace GymBase.BLAuth.BLTaiKhoan;

/// <summary>
/// Nghiệp vụ người dùng, dùng chung cho controller web (Controllers/) và mobile (Mob/Controllers/).
/// CRUD lấy từ <see cref="BaseService{TEntity,TDto,TCreateDto,TUpdateDto}"/>; ở đây map entity ↔ DTO
/// và chặn trùng tên đăng nhập, trùng email.
/// </summary>
public sealed class TaiKhoanService(
    ITaiKhoanRepository userRepository,
    TimeProvider timeProvider,
    ICurrentUser currentUser,
    IValidator<TaiKhoanCreateDto> createValidator,
    IValidator<TaiKhoanUpdateDto> updateValidator,
    IPasswordHasher<tai_khoan> passwordHasher,
    IPhienDangNhapRepository sessions,
    PhienHieuLucCache sessionCache,
    INhatKyQuanTri nhatKy,
    IGiaoDich giaoDich)
    : BaseService<tai_khoan, TaiKhoanDto, TaiKhoanCreateDto, TaiKhoanUpdateDto>(
        userRepository, timeProvider, currentUser, createValidator, updateValidator)
{
    private const string LoaiNhatKy = "tai_khoan";

    protected override string EntityDisplayName => "người dùng";

    /// <exception cref="ConflictException">
    /// <see cref="AuthErrorCodes.UserUsernameTaken"/>: đã có người dùng trùng ten_dang_nhap
    /// (không phân biệt hoa thường).
    /// </exception>
    protected override async Task BLBeforeCreateAsync(TaiKhoanCreateDto dto, CancellationToken cancellationToken)
    {
        var tenDangNhap = NormalizeUserName(dto.ten_dang_nhap);
        if (tenDangNhap is not null && await userRepository.DLExistsByTenDangNhapAsync(tenDangNhap, cancellationToken))
        {
            throw new ConflictException(
                nameof(TaiKhoanCreateDto.ten_dang_nhap),
                $"Tên đăng nhập '{tenDangNhap}' đã tồn tại.",
                AuthErrorCodes.UserUsernameTaken);
        }

        await EnsureEmailFreeAsync(EmailRules.Normalize(dto.email), null, nameof(TaiKhoanCreateDto.email), cancellationToken);
    }

    /// <exception cref="ConflictException"><see cref="AuthErrorCodes.UserEmailTaken"/>: email đã thuộc người dùng khác.</exception>
    /// <exception cref="BusinessRuleException"><see cref="AuthErrorCodes.UserSelfLockout"/>: tự khóa hoặc tự đổi vai trò của mình.</exception>
    protected override async Task BLBeforeUpdateAsync(Guid id, TaiKhoanUpdateDto dto, CancellationToken cancellationToken)
    {
        await EnsureEmailFreeAsync(EmailRules.Normalize(dto.email), id, nameof(TaiKhoanUpdateDto.email), cancellationToken);

        if (await userRepository.DLGetByIdAsync(id, cancellationToken) is { ngay_xoa: not null })
        {
            throw new NotFoundException("Không tìm thấy người dùng hoặc tài khoản đã bị xóa.");
        }

        // Không có bản ghi thì để bước cập nhật báo 404.
        if (CurrentUser.UserId == id
            && await userRepository.DLGetByIdAsync(id, cancellationToken) is { } current
            && (!dto.dang_hoat_dong || dto.vai_tro != current.vai_tro))
        {
            throw new BusinessRuleException(
                "Không thể tự khóa hoặc tự đổi vai trò của chính mình.", AuthErrorCodes.UserSelfLockout);
        }
    }

    /// <summary>Tạo tài khoản và ghi nhật ký quản trị.</summary>
    public override Task<TaiKhoanDto> BLCreateAsync(TaiKhoanCreateDto dto, CancellationToken cancellationToken) =>
        giaoDich.ExecuteAsync(
            async ct =>
            {
                var result = await base.BLCreateAsync(dto, ct);
                await nhatKy.BLGhiAsync(
                    new MucNhatKy(LoaiNhatKy, result.Id, "tao", Sau: new { result.ho_ten, result.vai_tro }), ct);
                return result;
            },
            cancellationToken);

    /// <summary>
    /// Tài khoản bị khóa thì thu hồi mọi phiên, để refresh token và access token đều hết dùng được ngay. Nhật ký chỉ ghi tên các
    /// ô đã đổi, không ghi email hay số điện thoại.
    /// </summary>
    public override async Task<TaiKhoanDto> BLUpdateAsync(Guid id, TaiKhoanUpdateDto dto, CancellationToken cancellationToken)
    {
        var result = await giaoDich.ExecuteAsync(
            async ct =>
            {
                var before = await userRepository.DLGetByIdAsync(id, ct);
                var after = await base.BLUpdateAsync(id, dto, ct);
                if (!after.dang_hoat_dong)
                {
                    await sessions.DLRevokeAllOfUserAsync(id, null, TimeProvider.GetUtcNow().UtcDateTime, ct);
                }

                if (before is not null)
                {
                    await nhatKy.BLGhiAsync(
                        new MucNhatKy(
                            LoaiNhatKy, id, "cap_nhat",
                            new { before.vai_tro, before.dang_hoat_dong },
                            new { after.vai_tro, after.dang_hoat_dong, o_da_doi = ChangedFields(before, after) }),
                        ct);
                }

                return after;
            },
            cancellationToken);

        if (!result.dang_hoat_dong)
        {
            sessionCache.InvalidateUser(id);
        }

        return result;
    }

    private static List<string> ChangedFields(tai_khoan before, TaiKhoanDto after)
    {
        (string Name, bool Changed)[] fields =
        [
            (nameof(after.ho_ten), before.ho_ten != after.ho_ten),
            (nameof(after.email), before.email != after.email),
            (nameof(after.so_dien_thoai), before.so_dien_thoai != after.so_dien_thoai),
            (nameof(after.vai_tro), before.vai_tro != after.vai_tro),
            (nameof(after.dang_hoat_dong), before.dang_hoat_dong != after.dang_hoat_dong),
        ];
        return fields.Where(field => field.Changed).Select(field => field.Name).ToList();
    }

    private async Task EnsureEmailFreeAsync(string email, Guid? exceptId, string field, CancellationToken cancellationToken)
    {
        if (await userRepository.DLExistsByEmailAsync(email, exceptId, cancellationToken))
        {
            throw new ConflictException(field, $"Email '{email}' đã được dùng.", AuthErrorCodes.UserEmailTaken);
        }
    }

    protected override TaiKhoanDto BLToDto(tai_khoan entity) => TaiKhoanMapper.ToDto(entity);

    private static string? NormalizeUserName(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    protected override tai_khoan BLCreateEntity(TaiKhoanCreateDto dto)
    {
        var user = new tai_khoan
        {
            ten_dang_nhap = NormalizeUserName(dto.ten_dang_nhap),
            ho_ten = dto.ho_ten.Trim(),
            email = EmailRules.Normalize(dto.email),
            so_dien_thoai = PhoneRules.NormalizeMobile(dto.so_dien_thoai),
            vai_tro = dto.vai_tro,
        };
        user.mat_khau_hash = passwordHasher.HashPassword(user, dto.mat_khau);
        return user;
    }

    protected override void BLApplyUpdate(tai_khoan entity, TaiKhoanUpdateDto dto)
    {
        entity.ho_ten = dto.ho_ten.Trim();
        entity.email = EmailRules.Normalize(dto.email);
        entity.so_dien_thoai = PhoneRules.NormalizeMobile(dto.so_dien_thoai);
        entity.vai_tro = dto.vai_tro;
        if (entity.dang_hoat_dong != dto.dang_hoat_dong)
        {
            entity.dang_hoat_dong = dto.dang_hoat_dong;
            entity.ngay_khoa = dto.dang_hoat_dong ? null : TimeProvider.GetUtcNow().UtcDateTime;
            entity.ly_do_khoa = null;
        }
    }
}
