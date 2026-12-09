using System.Collections.Concurrent;
using GymBase.ModuleContracts.CuocGoi;

namespace GymBase.TestDoubles;

/// <summary>Ghi lại các lần chặn tài khoản báo cho cuộc gọi, để test nhóm kết nối không cần dựng cả BL cuộc gọi.</summary>
public sealed class GhiNhanCuocGoiChan : ICuocGoiDongKhiChan
{
    private readonly ConcurrentQueue<(Guid NguoiChanId, Guid NguoiBiChanId)> _daGoi = new();

    public IReadOnlyList<(Guid NguoiChanId, Guid NguoiBiChanId)> DaGoi => [.. _daGoi];

    public Task BLDongKhiChanAsync(Guid nguoiChanId, Guid nguoiBiChanId, CancellationToken cancellationToken)
    {
        _daGoi.Enqueue((nguoiChanId, nguoiBiChanId));
        return Task.CompletedTask;
    }
}
