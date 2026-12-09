using System.Collections.Concurrent;
using GymBase.ModuleContracts.CuocGoi;

namespace GymBase.TestDoubles;

/// <summary>Cổng push chuông giả: ghi lại các lần đổ chuông và tắt chuông; bật <see cref="Hong"/> để giả lập FCM ném lỗi.</summary>
public sealed class FakeChuongGoi : IChuongGoi
{
    private readonly ConcurrentQueue<ChuongGoiDen> _doChuong = new();
    private readonly ConcurrentQueue<TatChuongDaGui> _tatChuong = new();

    public IReadOnlyList<ChuongGoiDen> DaDoChuong => [.. _doChuong];

    public IReadOnlyList<TatChuongDaGui> DaTatChuong => [.. _tatChuong];

    /// <summary>Bật lên thì mọi lần gọi ném lỗi, như FCM sập.</summary>
    public bool Hong { get; set; }

    public Task BLDoChuongAsync(ChuongGoiDen chuong, CancellationToken ct = default)
    {
        if (Hong)
        {
            throw new InvalidOperationException("FCM giả bị hỏng.");
        }

        _doChuong.Enqueue(chuong);
        return Task.CompletedTask;
    }

    public Task BLTatChuongAsync(Guid nguoiNhanId, Guid cuocGoiId, string trangThai, string? ketQua, CancellationToken ct = default)
    {
        if (Hong)
        {
            throw new InvalidOperationException("FCM giả bị hỏng.");
        }

        _tatChuong.Enqueue(new TatChuongDaGui(nguoiNhanId, cuocGoiId, trangThai, ketQua));
        return Task.CompletedTask;
    }

    public async Task BLDoChuongNhieuAsync(IReadOnlyList<ChuongGoiDen> chuongs, CancellationToken ct = default)
    {
        foreach (var chuong in chuongs)
        {
            await BLDoChuongAsync(chuong, ct);
        }
    }

    public async Task BLTatChuongNhieuAsync(
        IReadOnlyCollection<Guid> nguoiNhanIds,
        Guid cuocGoiId,
        string trangThai,
        string? ketQua,
        CancellationToken ct = default)
    {
        foreach (var nguoi in nguoiNhanIds)
        {
            await BLTatChuongAsync(nguoi, cuocGoiId, trangThai, ketQua, ct);
        }
    }
}

public sealed record TatChuongDaGui(Guid NguoiNhanId, Guid CuocGoiId, string TrangThai, string? KetQua);
