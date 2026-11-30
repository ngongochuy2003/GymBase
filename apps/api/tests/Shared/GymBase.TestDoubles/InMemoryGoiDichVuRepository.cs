using GymBase.DLBiz.Contract.DLGoiDichVu;
using GymBase.Entities.Biz;

namespace GymBase.TestDoubles;

/// <summary>Repository gói dịch vụ giả cho test. Không nạp sẵn gói nào: không có gói thì không giới hạn.</summary>
public sealed class InMemoryGoiDichVuRepository(
    InMemoryStore<goi_dich_vu> gois, InMemoryStore<tai_khoan_goi> taiKhoanGois)
    : IGoiDichVuRepository
{
    public Task<goi_dich_vu?> DLFindDangDungAsync(Guid taiKhoanId, DateTime bayGio, CancellationToken cancellationToken) =>
        Task.FromResult(taiKhoanGois.All()
            .Where(t => t.tai_khoan_id == taiKhoanId && t.ngay_bat_dau <= bayGio
                && (t.ngay_ket_thuc is null || t.ngay_ket_thuc > bayGio))
            .OrderByDescending(t => t.ngay_bat_dau)
            .Select(t => gois.Find(t.goi_dich_vu_id))
            .FirstOrDefault(g => g is not null));

    public Task<goi_dich_vu?> DLFindByMaAsync(string ma, CancellationToken cancellationToken) =>
        Task.FromResult(gois.All().FirstOrDefault(g => g.ma == ma));
}
