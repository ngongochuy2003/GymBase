using System.Collections.Concurrent;
using GymBase.ModuleContracts.CuocGoi;

namespace GymBase.TestDoubles;

/// <summary>Ghi lại các lần chặn tài khoản báo cho cuộc gọi, để test nhóm kết nối không cần dựng cả BL cuộc gọi.</summary>
public sealed class GhiNhanCuocGoiChan : ICuocGoiDongKhiChan
{
    private readonly ConcurrentQueue<(Guid NguoiChanId, Guid NguoiBiChanId)> _daGoi = new();

    public IReadOnlyList<(Guid NguoiChanId, Guid NguoiBiChanId)> DaGoi => [.. _daGoi];

    private readonly ConcurrentQueue<(Guid CuocTroChuyenId, Guid TaiKhoanId)> _daDuoi = new();

    /// <summary>Những người đã được báo là rời Nhóm chat.</summary>
    public IReadOnlyList<(Guid CuocTroChuyenId, Guid TaiKhoanId)> DaDuoiKhiRoiNhom => [.. _daDuoi];

    public Task BLDuoiKhiRoiNhomAsync(Guid cuocTroChuyenId, Guid taiKhoanId, CancellationToken cancellationToken)
    {
        _daDuoi.Enqueue((cuocTroChuyenId, taiKhoanId));
        return Task.CompletedTask;
    }

    public Task BLDongKhiChanAsync(Guid nguoiChanId, Guid nguoiBiChanId, CancellationToken cancellationToken)
    {
        _daGoi.Enqueue((nguoiChanId, nguoiBiChanId));
        return Task.CompletedTask;
    }
}
