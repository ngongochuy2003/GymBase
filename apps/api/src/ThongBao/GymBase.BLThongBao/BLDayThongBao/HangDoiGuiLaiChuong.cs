using System.Collections.Concurrent;
using System.Threading.Channels;

namespace GymBase.BLThongBao.BLDayThongBao;

/// <summary>Một tin đổ chuông hoặc tắt chuông gửi tới một thiết bị chưa được, cần gửi lại trước <paramref name="HetHan"/> (UTC).</summary>
public sealed record ViecGuiLaiChuong(Guid CuocGoiId, Guid NguoiNhanId, Guid ThietBiId, TinPush Tin, DateTime HetHan);

/// <summary>
/// Hàng đợi trong bộ nhớ giữa luồng cuộc gọi và <see cref="GuiLaiChuongWorker"/>. Không lưu DB: tin chỉ có nghĩa trong khoảng
/// 30 giây đổ chuông, API khởi động lại thì bỏ. Nhớ ai đã được tắt chuông, để không đổ chuông lại một cuộc gọi đã hủy hoặc đã nghe.
/// </summary>
public sealed class HangDoiGuiLaiChuong(TimeProvider timeProvider)
{
    /// <summary>Nhớ việc tắt chuông lâu hơn hẳn thời gian đổ chuông, sau đó dọn.</summary>
    private static readonly TimeSpan NhoTatChuong = TimeSpan.FromMinutes(5);

    private sealed record ChuongCuaNguoi(CancellationTokenSource DaTat, DateTime Tao);

    private readonly Channel<ViecGuiLaiChuong> _viecs = Channel.CreateUnbounded<ViecGuiLaiChuong>();
    private readonly ConcurrentDictionary<(Guid CuocGoiId, Guid NguoiNhanId), ChuongCuaNguoi> _chuongs = new();

    public void Them(ViecGuiLaiChuong viec) => _viecs.Writer.TryWrite(viec);

    public IAsyncEnumerable<ViecGuiLaiChuong> DocAsync(CancellationToken ct) => _viecs.Reader.ReadAllAsync(ct);

    /// <summary>Từ lúc này không đổ chuông cuộc gọi cho người này nữa, kể cả lần gửi đang chạy.</summary>
    public void DanhDauTatChuong(Guid cuocGoiId, Guid nguoiNhanId)
    {
        DonCu();
        LayChuong(cuocGoiId, nguoiNhanId).DaTat.Cancel();
    }

    /// <summary>Token bị hủy khi cuộc gọi được tắt chuông với người này.</summary>
    public CancellationToken TokenTatChuong(Guid cuocGoiId, Guid nguoiNhanId) => LayChuong(cuocGoiId, nguoiNhanId).DaTat.Token;

    private ChuongCuaNguoi LayChuong(Guid cuocGoiId, Guid nguoiNhanId) => _chuongs.GetOrAdd(
        (cuocGoiId, nguoiNhanId), _ => new ChuongCuaNguoi(new CancellationTokenSource(), timeProvider.GetUtcNow().UtcDateTime));

    private void DonCu()
    {
        var han = timeProvider.GetUtcNow().UtcDateTime - NhoTatChuong;
        foreach (var (khoa, chuong) in _chuongs)
        {
            if (chuong.Tao < han)
            {
                _chuongs.TryRemove(khoa, out _);
            }
        }
    }
}
