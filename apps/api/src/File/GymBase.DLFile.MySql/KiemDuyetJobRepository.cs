using System.Linq.Expressions;
using GymBase.Base.Paging;
using GymBase.DLFile.Contract;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLFile.MySql;

public sealed class KiemDuyetJobRepository(AppDbContext db) : BaseRepository<kiem_duyet_job>(db), IKiemDuyetJobRepository
{
    protected override IReadOnlyList<Expression<Func<kiem_duyet_job, string?>>> SearchColumns { get; } =
        [e => e.policy_version, e => e.loi_cuoi];

    protected override QueryColumns<kiem_duyet_job> AllowedColumns => KiemDuyetQueryColumns.JobAllowed;

    public async Task<IReadOnlyList<kiem_duyet_job>> DLFindReadyJobsAsync(DateTime now, int soLuong, CancellationToken ct = default) =>
        await Set
            .AsNoTracking()
            .Where(j => (j.trang_thai == TrangThaiJobKiemDuyet.cho && j.thoi_diem_chay_tiep <= now)
                        || (j.trang_thai == TrangThaiJobKiemDuyet.dang_chay && j.lease_until < now))
            .OrderBy(j => j.thoi_diem_chay_tiep)
            .ThenBy(j => j.ngay_tao)
            .Take(soLuong)
            .ToListAsync(ct);

    public async Task<bool> DLTryClaimJobAsync(
        kiem_duyet_job daThay, DateTime leaseUntil, string lockToken, DateTime now, CancellationToken ct = default)
    {
        var id = daThay.Id;
        var trangThai = daThay.trang_thai;
        var leaseCu = daThay.lease_until;
        var capNhat = await Set
            .Where(j => j.Id == id && j.trang_thai == trangThai && j.lease_until == leaseCu)
            .ExecuteUpdateAsync(
                s => s.SetProperty(j => j.trang_thai, TrangThaiJobKiemDuyet.dang_chay)
                    .SetProperty(j => j.lease_until, leaseUntil)
                    .SetProperty(j => j.lock_token, lockToken)
                    .SetProperty(j => j.ngay_cap_nhat, now),
                ct);
        return capNhat == 1;
    }

    public async Task<bool> DLCompleteJobAsync(
        Guid jobId,
        string lockToken,
        TrangThaiJobKiemDuyet trangThaiMoi,
        int soLanThu,
        DateTime thoiDiemChayTiep,
        string? loiCuoi,
        DateTime now,
        CancellationToken ct = default)
    {
        var capNhat = await Set
            .Where(j => j.Id == jobId && j.lock_token == lockToken)
            .ExecuteUpdateAsync(
                s => s.SetProperty(j => j.trang_thai, trangThaiMoi)
                    .SetProperty(j => j.so_lan_thu, soLanThu)
                    .SetProperty(j => j.thoi_diem_chay_tiep, thoiDiemChayTiep)
                    .SetProperty(j => j.lease_until, (DateTime?)null)
                    .SetProperty(j => j.lock_token, (string?)null)
                    .SetProperty(j => j.loi_cuoi, loiCuoi)
                    .SetProperty(j => j.ngay_cap_nhat, now),
                ct);
        return capNhat == 1;
    }

    public Task<int> DLCountPendingJobsAsync(CancellationToken ct = default) =>
        Set.AsNoTracking()
            .CountAsync(j => j.trang_thai == TrangThaiJobKiemDuyet.cho || j.trang_thai == TrangThaiJobKiemDuyet.dang_chay, ct);

    public Task<kiem_duyet_job?> DLFindByTepTinAndVersionAsync(
        Guid tepTinId, string objectVersionHash, string policyVersion, CancellationToken ct = default) =>
        Set.AsNoTracking()
            .FirstOrDefaultAsync(
                j => j.tep_tin_id == tepTinId && j.object_version_hash == objectVersionHash && j.policy_version == policyVersion,
                ct);
}
