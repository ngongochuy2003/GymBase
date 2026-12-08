using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.Entities.Biz;

namespace GymBase.TestDoubles;

/// <summary>Repository nháp lộ trình giả cho test.</summary>
public sealed class InMemoryLoTrinhNhapRepository(InMemoryStore<lo_trinh_nhap> nhaps) : ILoTrinhNhapRepository
{
    public Task<lo_trinh_nhap?> DLFindByNguoiTaoAsync(Guid nguoiTaoId, CancellationToken cancellationToken) =>
        Task.FromResult(nhaps.All().FirstOrDefault(n => n.nguoi_tao_id == nguoiTaoId));

    public Task DLInsertAsync(lo_trinh_nhap nhap, CancellationToken cancellationToken)
    {
        nhaps.TryAdd(nhap);
        return Task.CompletedTask;
    }

    public Task DLUpdateAsync(lo_trinh_nhap nhap, CancellationToken cancellationToken)
    {
        nhaps.TryReplace(nhap);
        return Task.CompletedTask;
    }

    public Task DLDeleteByNguoiTaoAsync(Guid nguoiTaoId, CancellationToken cancellationToken)
    {
        foreach (var nhap in nhaps.All().Where(n => n.nguoi_tao_id == nguoiTaoId))
        {
            nhaps.TryRemove(nhap.Id);
        }

        return Task.CompletedTask;
    }
}
