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
    private readonly ConcurrentQueue<(Guid PhongId, Guid TaiKhoanId)> _daDuoi = new();
    private readonly ConcurrentDictionary<Guid, HashSet<Guid>> _phong = new();

    public IReadOnlyList<TokenDaCap> DaCap => [.. _daCap];

    public IReadOnlyList<Guid> DaDong => [.. _daDong];

    /// <summary>Người đã bị đuổi khỏi phòng.</summary>
    public IReadOnlyList<(Guid PhongId, Guid TaiKhoanId)> DaDuoi => [.. _daDuoi];

    /// <summary>Bật lên thì mọi hàm hỏi LiveKit (danh sách phòng, người trong phòng) ném lỗi, như LiveKit đã chết.</summary>
    public bool LiveKitChet { get; set; }

    /// <summary>
    /// Chạy ở đầu mọi hàm gọi HTTP tới LiveKit, nhận token hủy của người gọi. Ném <see cref="TaskCanceledException"/> là giả lập
    /// HttpClient hết giờ.
    /// </summary>
    public Action<CancellationToken>? KhiGoiHttp { get; set; }

    /// <summary>Chạy mỗi khi cấp token (giả lập việc xảy ra giữa chừng lúc cấp phòng).</summary>
    public Action? KhiCapToken { get; set; }

    public bool DoiChieuDuoc => true;

    public DateTimeOffset Gio { get; set; } = DateTimeOffset.UtcNow;

    public Task<ThongTinVaoPhong> TaoThongTinVaoAsync(Guid phongId, Guid taiKhoanId, TimeSpan hanSong, CancellationToken ct = default)
    {
        KhiCapToken?.Invoke();
        var het = Gio.UtcDateTime + hanSong;
        _daCap.Enqueue(new TokenDaCap(phongId, taiKhoanId, hanSong));
        return Task.FromResult(new ThongTinVaoPhong("wss://fake.livekit.test", $"fake-token:{phongId}:{taiKhoanId}", het));
    }

    /// <summary>Dựng một phòng đang có sẵn ở "LiveKit" cùng những người đang ở trong đó.</summary>
    public void DungPhong(Guid phongId, params Guid[] nguoi) => _phong[phongId] = [.. nguoi];

    public void XoaPhongKhongGhi(Guid phongId) => _phong.TryRemove(phongId, out _);

    public Task DongPhongAsync(Guid phongId, CancellationToken ct = default)
    {
        KhiGoiHttp?.Invoke(ct);
        _daDong.Enqueue(phongId);
        _phong.TryRemove(phongId, out _);
        return Task.CompletedTask;
    }

    public Task<IReadOnlyCollection<Guid>> LayDanhSachPhongAsync(CancellationToken ct = default)
    {
        KiemTraSong(ct);
        return Task.FromResult<IReadOnlyCollection<Guid>>([.. _phong.Keys]);
    }

    public Task<IReadOnlyCollection<Guid>> LayNguoiTrongPhongAsync(Guid phongId, CancellationToken ct = default)
    {
        KiemTraSong(ct);
        return Task.FromResult<IReadOnlyCollection<Guid>>(
            _phong.TryGetValue(phongId, out var nguoi) ? [.. nguoi] : []);
    }

    public Task DuoiKhoiPhongAsync(Guid phongId, Guid taiKhoanId, CancellationToken ct = default)
    {
        KhiGoiHttp?.Invoke(ct);
        _daDuoi.Enqueue((phongId, taiKhoanId));
        if (_phong.TryGetValue(phongId, out var nguoi))
        {
            nguoi.Remove(taiKhoanId);
        }

        return Task.CompletedTask;
    }

    private void KiemTraSong(CancellationToken ct)
    {
        KhiGoiHttp?.Invoke(ct);
        if (LiveKitChet)
        {
            throw new HttpRequestException("LiveKit không trả lời.");
        }
    }
}

public sealed record TokenDaCap(Guid PhongId, Guid TaiKhoanId, TimeSpan HanSong);
