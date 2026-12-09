using System.Collections.Concurrent;
using GymBase.ModuleContracts.Realtime;

namespace GymBase.TestDoubles;

/// <summary>Bộ phát sự kiện giả: không gửi đi đâu, chỉ ghi lại các sự kiện đã phát theo thứ tự.</summary>
public sealed class FakeRealtimePublisher : IRealtimePublisher
{
    private readonly ConcurrentQueue<SuKienDaPhat> _daPhat = new();

    public IReadOnlyList<SuKienDaPhat> DaPhat => [.. _daPhat];

    public Task PhatAsync(Guid taiKhoanId, string suKien, object duLieu, CancellationToken ct = default)
    {
        _daPhat.Enqueue(new SuKienDaPhat(taiKhoanId, suKien, duLieu));
        return Task.CompletedTask;
    }

    public void Xoa() => _daPhat.Clear();
}

public sealed record SuKienDaPhat(Guid TaiKhoanId, string SuKien, object DuLieu);
