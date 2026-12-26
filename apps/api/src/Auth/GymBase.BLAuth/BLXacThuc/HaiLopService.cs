using FluentValidation;
using GymBase.Base.Auth;
using GymBase.Base.Crud;
using GymBase.Base.Entities;
using GymBase.Base.Exceptions;
using GymBase.Base.Validation;
using GymBase.DLAuth.Contract.DLTaiKhoan;
using GymBase.Entities.Auth;
using GymBase.ModuleContracts.QuanTri;
using Microsoft.AspNetCore.Identity;

namespace GymBase.BLAuth.BLXacThuc;

/// <summary>Đăng nhập hai lớp bằng ứng dụng tạo mã (TOTP): thiết lập, tắt và kiểm mã lúc đăng nhập. Chỉ Admin bật được.</summary>
public sealed class HaiLopService(
    ITaiKhoanRepository users,
    MatKhauVerifier passwordVerifier,
    IBaoMatBiMat baoMat,
    LoginThrottle throttle,
    ICurrentUser currentUser,
    TimeProvider timeProvider,
    INhatKyQuanTri nhatKy,
    IGiaoDich giaoDich,
    IValidator<KhoiTaoHaiLopDto> khoiTaoValidator,
    IValidator<BatHaiLopDto> batValidator,
    IValidator<TatHaiLopDto> tatValidator)
{
    private const string NhaPhatHanh = "GymBase Admin";
    private const string LoaiNhatKy = "tai_khoan";

    /// <summary>Sinh khóa mới để quét vào ứng dụng tạo mã. Chưa có hiệu lực cho tới khi <see cref="BLBatAsync"/> nhận đúng một mã.</summary>
    /// <exception cref="ValidationFailedException">Mật khẩu hiện tại sai.</exception>
    /// <exception cref="BusinessRuleException"><see cref="AuthErrorCodes.TotpAlreadyEnabled"/>: đang bật rồi.</exception>
    public async Task<KhoiTaoHaiLopKetQuaDto> BLKhoiTaoAsync(KhoiTaoHaiLopDto dto, CancellationToken cancellationToken)
    {
        await khoiTaoValidator.ValidateOrThrowAsync(dto, cancellationToken);
        var user = await LayAdminHienTaiAsync(cancellationToken);
        KiemMatKhau(user, dto.mat_khau, nameof(KhoiTaoHaiLopDto.mat_khau));
        if (user.hai_lop_bat)
        {
            throw new BusinessRuleException("Đăng nhập hai lớp đang bật. Hãy tắt trước khi thiết lập lại.", AuthErrorCodes.TotpAlreadyEnabled);
        }

        var khoa = MaTotp.TaoKhoa();
        user.hai_lop_bi_mat = baoMat.MaHoa(khoa);
        user.hai_lop_buoc_cuoi = null;
        await users.DLUpdateAsync(user, cancellationToken);
        return new KhoiTaoHaiLopKetQuaDto(khoa, MaTotp.TaoUri(NhaPhatHanh, user.email ?? user.ho_ten, khoa));
    }

    /// <summary>Bật sau khi người dùng nhập đúng mã đầu tiên, để không ai tự khóa mình vì quét nhầm.</summary>
    /// <exception cref="ValidationFailedException">Mã sai hoặc chưa khởi tạo.</exception>
    public async Task BLBatAsync(BatHaiLopDto dto, CancellationToken cancellationToken)
    {
        await batValidator.ValidateOrThrowAsync(dto, cancellationToken);
        var user = await LayAdminHienTaiAsync(cancellationToken);
        if (user.hai_lop_bat)
        {
            return;
        }

        if (!DungMa(user, dto.ma))
        {
            throw new ValidationFailedException(nameof(BatHaiLopDto.ma), "Mã không đúng hoặc đã hết hạn.");
        }

        user.hai_lop_bat = true;
        await LuuAsync(user, "bat_hai_lop", cancellationToken);
    }

    /// <summary>Tự tắt; cần cả mật khẩu lẫn mã đang chạy để phiên bị chiếm không gỡ được lớp bảo vệ.</summary>
    public async Task BLTatAsync(TatHaiLopDto dto, CancellationToken cancellationToken)
    {
        await tatValidator.ValidateOrThrowAsync(dto, cancellationToken);
        var user = await LayAdminHienTaiAsync(cancellationToken);
        if (!user.hai_lop_bat)
        {
            return;
        }

        KiemMatKhau(user, dto.mat_khau, nameof(TatHaiLopDto.mat_khau));
        if (!DungMa(user, dto.ma))
        {
            throw new ValidationFailedException(nameof(TatHaiLopDto.ma), "Mã không đúng hoặc đã hết hạn.");
        }

        XoaThietLap(user);
        await LuuAsync(user, "tat_hai_lop", cancellationToken);
    }

    /// <summary>Admin khác gỡ hai lớp cho người mất điện thoại.</summary>
    /// <exception cref="BusinessRuleException"><see cref="AuthErrorCodes.UserSelfLockout"/>: tự gỡ cho mình phải qua <see cref="BLTatAsync"/>.</exception>
    public async Task BLGoChoTaiKhoanAsync(Guid taiKhoanId, CancellationToken cancellationToken)
    {
        if (taiKhoanId == currentUser.UserId)
        {
            throw new BusinessRuleException("Hãy tắt đăng nhập hai lớp của chính mình ở trang Bảo mật.", AuthErrorCodes.UserSelfLockout);
        }

        var user = await users.DLGetByIdAsync(taiKhoanId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy người dùng.");
        if (user.hai_lop_bi_mat is null)
        {
            return;
        }

        XoaThietLap(user);
        await LuuAsync(user, "tat_hai_lop", cancellationToken);
    }

    /// <summary>
    /// Kiểm lớp thứ hai lúc đăng nhập, chỉ gọi khi lớp thứ nhất đã đúng. Tài khoản không bật thì cho qua. Mã sai tính vào số lần
    /// đăng nhập sai nên không dò được 6 số.
    /// </summary>
    /// <exception cref="UnauthorizedException">
    /// <see cref="AuthErrorCodes.TotpRequired"/>: chưa gửi mã; <see cref="AuthErrorCodes.TotpInvalid"/>: mã sai hoặc đang bị khóa tạm.
    /// </exception>
    public async Task BLKiemKhiDangNhapAsync(tai_khoan user, string? ma, CancellationToken cancellationToken)
    {
        if (!user.hai_lop_bat)
        {
            return;
        }

        if (string.IsNullOrWhiteSpace(ma))
        {
            throw new UnauthorizedException("Nhập mã 6 số trong ứng dụng xác thực để tiếp tục.", AuthErrorCodes.TotpRequired);
        }

        var khoaDem = $"totp:{user.Id}";
        var dangKhoa = throttle.IsLocked(khoaDem);
        if (dangKhoa || !DungMa(user, ma.Trim()))
        {
            if (!dangKhoa)
            {
                throttle.RecordFailure(khoaDem);
            }

            throw new UnauthorizedException("Mã xác thực không đúng hoặc đã hết hạn.", AuthErrorCodes.TotpInvalid);
        }

        // Lưu bước vừa dùng trước khi cấp phiên; hai request cùng một mã thì chỉ một request thắng.
        if (!await users.DLGhiBuocHaiLopAsync(user.Id, user.hai_lop_buoc_cuoi!.Value, cancellationToken))
        {
            throw new UnauthorizedException("Mã xác thực không đúng hoặc đã hết hạn.", AuthErrorCodes.TotpInvalid);
        }

        throttle.Reset(khoaDem);
    }

    /// <summary>Đúng thì ghi bước vừa dùng vào <paramref name="user"/> (chưa lưu database).</summary>
    private bool DungMa(tai_khoan user, string ma)
    {
        var khoa = user.hai_lop_bi_mat is { } daMaHoa ? baoMat.GiaiMa(daMaHoa) : null;
        if (khoa is null || MaTotp.TimBuocKhop(khoa, ma, timeProvider.GetUtcNow(), user.hai_lop_buoc_cuoi) is not { } buoc)
        {
            return false;
        }

        user.hai_lop_buoc_cuoi = buoc;
        return true;
    }

    private void KiemMatKhau(tai_khoan user, string matKhau, string truong)
    {
        if (passwordVerifier.Verify(user, matKhau) == PasswordVerificationResult.Failed)
        {
            throw new ValidationFailedException(truong, "Mật khẩu hiện tại không đúng.");
        }
    }

    private async Task<tai_khoan> LayAdminHienTaiAsync(CancellationToken cancellationToken)
    {
        var user = (currentUser.UserId is { } id ? await users.DLGetByIdAsync(id, cancellationToken) : null)
            ?? throw new UnauthorizedException();
        return user.vai_tro == AppRoles.Admin ? user : throw new ForbiddenException();
    }

    private static void XoaThietLap(tai_khoan user)
    {
        user.hai_lop_bat = false;
        user.hai_lop_bi_mat = null;
        user.hai_lop_buoc_cuoi = null;
    }

    private Task LuuAsync(tai_khoan user, string hanhDong, CancellationToken cancellationToken) =>
        giaoDich.ExecuteAsync(
            async ct =>
            {
                user.MarkUpdated(currentUser.UserName, timeProvider.GetUtcNow().UtcDateTime);
                await users.DLUpdateAsync(user, ct);
                await nhatKy.BLGhiAsync(new MucNhatKy(LoaiNhatKy, user.Id, hanhDong), ct);
            },
            cancellationToken);
}
