using GymBase.DLAuth.Contract.DLPhienDangNhap;
using GymBase.Entities.Auth;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLAuth.MySql.DLPhienDangNhap;

/// <summary>Truy cập bảng <c>phien_dang_nhap</c>.</summary>
public sealed class PhienDangNhapRepository(AppDbContext db) : BaseRepository<phien_dang_nhap>(db), IPhienDangNhapRepository
{
    public Task<phien_dang_nhap?> DLFindByTokenHashAsync(string tokenHash, CancellationToken cancellationToken) =>
        Set.FirstOrDefaultAsync(s => s.token_hash == tokenHash || s.token_hash_truoc == tokenHash, cancellationToken);

    public async Task<bool> DLRotateAsync(
        Guid sessionId, string expectedHash, string newHash, string previousHash,
        DateTime rotatedAt, DateTime expiresAt, CancellationToken cancellationToken) =>
        await Set
            .Where(s => s.Id == sessionId && s.token_hash == expectedHash && s.ngay_thu_hoi == null)
            .ExecuteUpdateAsync(
                update => update
                    .SetProperty(s => s.token_hash, newHash)
                    .SetProperty(s => s.token_hash_truoc, previousHash)
                    .SetProperty(s => s.ngay_xoay_vong, rotatedAt)
                    .SetProperty(s => s.ngay_het_han, expiresAt),
                cancellationToken) == 1;

    public Task DLRevokeAsync(Guid sessionId, DateTime revokedAt, CancellationToken cancellationToken) =>
        Set.Where(s => s.Id == sessionId && s.ngay_thu_hoi == null)
            .ExecuteUpdateAsync(update => update.SetProperty(s => s.ngay_thu_hoi, revokedAt), cancellationToken);

    public Task DLRevokeAllOfUserAsync(Guid userId, Guid? exceptSessionId, DateTime revokedAt, CancellationToken cancellationToken) =>
        Set.Where(s => s.tai_khoan_id == userId && s.ngay_thu_hoi == null && s.Id != exceptSessionId)
            .ExecuteUpdateAsync(update => update.SetProperty(s => s.ngay_thu_hoi, revokedAt), cancellationToken);

    public Task DLDeleteAllOfUserAsync(Guid userId, CancellationToken cancellationToken) =>
        Set.Where(s => s.tai_khoan_id == userId).ExecuteDeleteAsync(cancellationToken);

    public async Task<IReadOnlyList<phien_dang_nhap>> DLFindHieuLucAsync(
        Guid userId, DateTime now, CancellationToken cancellationToken) =>
        await Set.Where(s => s.tai_khoan_id == userId && s.ngay_thu_hoi == null && s.ngay_het_han > now && s.ngay_het_han_toi_da > now)
            .OrderByDescending(s => s.ngay_xoay_vong ?? s.ngay_tao)
            .ToListAsync(cancellationToken);

    public Task<int> DLCountTaiKhoanDungAsync(DateTime tu, CancellationToken cancellationToken) =>
        Set.Where(s => (s.ngay_xoay_vong ?? s.ngay_tao) >= tu)
            .Select(s => s.tai_khoan_id)
            .Distinct()
            .CountAsync(cancellationToken);
}
