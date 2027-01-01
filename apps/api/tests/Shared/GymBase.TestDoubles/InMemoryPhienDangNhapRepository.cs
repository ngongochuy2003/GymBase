using GymBase.DLAuth.Contract.DLPhienDangNhap;
using GymBase.Entities.Auth;

namespace GymBase.TestDoubles;

/// <summary>Repository phiên đăng nhập giả cho test.</summary>
public sealed class InMemoryPhienDangNhapRepository(InMemoryStore<phien_dang_nhap> store)
    : InMemoryBaseRepository<phien_dang_nhap>(store), IPhienDangNhapRepository
{
    public Task<phien_dang_nhap?> DLFindByTokenHashAsync(string tokenHash, CancellationToken cancellationToken) =>
        Task.FromResult(Store.All().FirstOrDefault(s => s.token_hash == tokenHash || s.token_hash_truoc == tokenHash));

    public Task<bool> DLRotateAsync(
        Guid sessionId, string expectedHash, string newHash, string previousHash,
        DateTime rotatedAt, DateTime expiresAt, CancellationToken cancellationToken)
    {
        var session = Store.Find(sessionId);
        if (session is null || session.token_hash != expectedHash || session.ngay_thu_hoi is not null)
        {
            return Task.FromResult(false);
        }

        session.token_hash = newHash;
        session.token_hash_truoc = previousHash;
        session.ngay_xoay_vong = rotatedAt;
        session.ngay_het_han = expiresAt;
        return Task.FromResult(Store.TryReplace(session));
    }

    public Task DLRevokeAsync(Guid sessionId, DateTime revokedAt, CancellationToken cancellationToken)
    {
        var session = Store.Find(sessionId);
        if (session is { ngay_thu_hoi: null })
        {
            session.ngay_thu_hoi = revokedAt;
            Store.TryReplace(session);
        }

        return Task.CompletedTask;
    }

    public Task DLRevokeAllOfUserAsync(Guid userId, Guid? exceptSessionId, DateTime revokedAt, CancellationToken cancellationToken)
    {
        foreach (var session in Store.All().Where(s => s.tai_khoan_id == userId && s.ngay_thu_hoi is null && s.Id != exceptSessionId))
        {
            session.ngay_thu_hoi = revokedAt;
            Store.TryReplace(session);
        }

        return Task.CompletedTask;
    }

    public Task<IReadOnlyList<phien_dang_nhap>> DLFindHieuLucAsync(Guid userId, DateTime now, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<phien_dang_nhap>>(Store.All()
            .Where(s => s.tai_khoan_id == userId && s.ngay_thu_hoi is null && s.ngay_het_han > now)
            .OrderByDescending(s => s.ngay_xoay_vong ?? s.ngay_tao)
            .ToList());

    public Task<int> DLCountTaiKhoanDungAsync(DateTime tu, CancellationToken cancellationToken) =>
        Task.FromResult(Store.All()
            .Where(s => (s.ngay_xoay_vong ?? s.ngay_tao) >= tu)
            .Select(s => s.tai_khoan_id)
            .Distinct()
            .Count());

    public async Task DLDeleteAllOfUserAsync(Guid userId, CancellationToken cancellationToken)
    {
        foreach (var session in Store.All().Where(s => s.tai_khoan_id == userId).ToList())
        {
            await DLDeleteAsync(session.Id, cancellationToken);
        }
    }
}
