using System.Collections.Concurrent;
using GymBase.ModuleContracts.CuocGoi;

namespace GymBase.TestDoubles;

/// <summary>
/// Cổng phòng gọi giả: không nối tới LiveKit, chỉ ghi lại token đã cấp (đúng một phòng, một tài khoản, một hạn) và phòng đã đóng.
/// </summary>
public sealed class FakePhongGoi : IPhongGoi
{
    private readonly ConcurrentQueue<TokenDaCap> _daCap = new();
    private readonly ConcurrentQueue<Guid> _daDong = new();

    public IReadOnlyList<TokenDaCap> DaCap => [.. _daCap];

    public IReadOnlyList<Guid> DaDong => [.. _daDong];

    public DateTimeOffset Gio { get; set; } = DateTimeOffset.UtcNow;

    public Task<ThongTinVaoPhong> TaoThongTinVaoAsync(Guid phongId, Guid taiKhoanId, TimeSpan hanSong, CancellationToken ct = default)
    {
        var het = Gio.UtcDateTime + hanSong;
        _daCap.Enqueue(new TokenDaCap(phongId, taiKhoanId, hanSong));
        return Task.FromResult(new ThongTinVaoPhong("wss://fake.livekit.test", $"fake-token:{phongId}:{taiKhoanId}", het));
    }

    public Task DongPhongAsync(Guid phongId, CancellationToken ct = default)
    {
        _daDong.Enqueue(phongId);
        return Task.CompletedTask;
    }
}

public sealed record TokenDaCap(Guid PhongId, Guid TaiKhoanId, TimeSpan HanSong);
