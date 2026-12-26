using GymBase.Base.Auth;
using GymBase.Base.Crud;
using GymBase.Base.Exceptions;
using GymBase.DLAuth.Contract.DLPhienDangNhap;
using GymBase.ModuleContracts.QuanTri;

namespace GymBase.BLAuth.BLXacThuc;

/// <summary>Admin xem và thu hồi phiên đăng nhập của một tài khoản.</summary>
public sealed class PhienQuanTriService(
    IPhienDangNhapRepository sessions,
    PhienHieuLucCache sessionCache,
    ICurrentUser currentUser,
    TimeProvider timeProvider,
    INhatKyQuanTri nhatKy,
    IGiaoDich giaoDich)
{
    private DateTime UtcNow => timeProvider.GetUtcNow().UtcDateTime;

    public async Task<IReadOnlyList<PhienQuanTriDto>> BLLayPhienAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        (await sessions.DLFindHieuLucAsync(taiKhoanId, UtcNow, cancellationToken))
            .Select(s => new PhienQuanTriDto(
                s.Id, s.ten_thiet_bi, s.ngay_tao, s.ngay_xoay_vong ?? s.ngay_tao, s.ngay_het_han, s.Id == currentUser.SessionId))
            .ToList();

    /// <summary>Thu hồi một phiên của tài khoản.</summary>
    /// <exception cref="NotFoundException">Phiên không có hoặc không thuộc tài khoản này.</exception>
    public async Task BLThuHoiAsync(Guid taiKhoanId, Guid phienId, CancellationToken cancellationToken)
    {
        if (await sessions.DLGetByIdAsync(phienId, cancellationToken) is not { } phien || phien.tai_khoan_id != taiKhoanId)
        {
            throw new NotFoundException("Không tìm thấy phiên đăng nhập.");
        }

        await giaoDich.ExecuteAsync(
            async ct =>
            {
                await sessions.DLRevokeAsync(phienId, UtcNow, ct);
                await GhiNhatKyAsync(taiKhoanId, new { phien_id = phienId }, ct);
            },
            cancellationToken);
        sessionCache.Invalidate(phienId);
    }

    /// <summary>Thu hồi mọi phiên; giữ lại phiên đang dùng nếu Admin làm trên chính tài khoản của mình.</summary>
    public async Task BLThuHoiTatCaAsync(Guid taiKhoanId, CancellationToken cancellationToken)
    {
        await giaoDich.ExecuteAsync(
            async ct =>
            {
                await sessions.DLRevokeAllOfUserAsync(taiKhoanId, currentUser.SessionId, UtcNow, ct);
                await GhiNhatKyAsync(taiKhoanId, new { tat_ca = true }, ct);
            },
            cancellationToken);
        sessionCache.InvalidateUser(taiKhoanId);
    }

    private Task GhiNhatKyAsync(Guid taiKhoanId, object sau, CancellationToken cancellationToken) =>
        nhatKy.BLGhiAsync(new MucNhatKy("tai_khoan", taiKhoanId, "thu_hoi_phien", Sau: sau), cancellationToken);
}
