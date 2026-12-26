using GymBase.Base.Paging;
using GymBase.DLFile.Contract;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.TestDoubles;

public sealed class InMemoryKiemDuyetJobRepository(InMemoryStore<kiem_duyet_job> store)
    : InMemoryBaseRepository<kiem_duyet_job>(store), IKiemDuyetJobRepository
{
    protected override IEnumerable<string?> GetSearchValues(kiem_duyet_job entity) => [entity.policy_version, entity.loi_cuoi];

    protected override QueryColumns<kiem_duyet_job> AllowedColumns => KiemDuyetQueryColumns.JobAllowed;

    public Task<IReadOnlyList<kiem_duyet_job>> DLFindReadyJobsAsync(DateTime now, int soLuong, CancellationToken ct = default)
    {
        var list = Store.All()
            .Where(j => (j.trang_thai == TrangThaiJobKiemDuyet.cho && j.thoi_diem_chay_tiep <= now)
                        || (j.trang_thai == TrangThaiJobKiemDuyet.dang_chay && j.lease_until < now))
            .OrderBy(j => j.thoi_diem_chay_tiep)
            .ThenBy(j => j.ngay_tao)
            .Take(soLuong)
            .ToList();
        return Task.FromResult<IReadOnlyList<kiem_duyet_job>>(list);
    }

    public Task<bool> DLTryClaimJobAsync(
        kiem_duyet_job daThay, DateTime leaseUntil, string lockToken, DateTime now, CancellationToken ct = default)
    {
        lock (Store)
        {
            var hienTai = Store.Find(daThay.Id);
            if (hienTai == null || hienTai.trang_thai != daThay.trang_thai || hienTai.lease_until != daThay.lease_until)
            {
                return Task.FromResult(false);
            }

            hienTai.trang_thai = TrangThaiJobKiemDuyet.dang_chay;
            hienTai.lease_until = leaseUntil;
            hienTai.lock_token = lockToken;
            hienTai.ngay_cap_nhat = now;
            return Task.FromResult(Store.TryReplace(hienTai));
        }
    }

    public Task<bool> DLCompleteJobAsync(
        Guid jobId,
        string lockToken,
        TrangThaiJobKiemDuyet trangThaiMoi,
        int soLanThu,
        DateTime thoiDiemChayTiep,
        string? loiCuoi,
        DateTime now,
        CancellationToken ct = default)
    {
        lock (Store)
        {
            var hienTai = Store.Find(jobId);
            if (hienTai == null || !string.Equals(hienTai.lock_token, lockToken, StringComparison.Ordinal))
            {
                return Task.FromResult(false);
            }

            hienTai.trang_thai = trangThaiMoi;
            hienTai.so_lan_thu = soLanThu;
            hienTai.thoi_diem_chay_tiep = thoiDiemChayTiep;
            hienTai.lease_until = null;
            hienTai.lock_token = null;
            hienTai.loi_cuoi = loiCuoi;
            hienTai.ngay_cap_nhat = now;
            return Task.FromResult(Store.TryReplace(hienTai));
        }
    }

    public Task<int> DLCountPendingJobsAsync(CancellationToken ct = default) =>
        Task.FromResult(Store.All().Count(j => j.trang_thai is TrangThaiJobKiemDuyet.cho or TrangThaiJobKiemDuyet.dang_chay));

    public Task<kiem_duyet_job?> DLFindByTepTinAndVersionAsync(
        Guid tepTinId, string objectVersionHash, string policyVersion, CancellationToken ct = default) =>
        Task.FromResult(Store.All().FirstOrDefault(
            j => j.tep_tin_id == tepTinId && j.object_version_hash == objectVersionHash && j.policy_version == policyVersion));
}
