using GymBase.ModuleContracts.CuocGoi;
using Microsoft.Extensions.Logging;

namespace GymBase.BLBiz.BLCuocGoi;

// TODO(CALL): bỏ lớp này khi LiveKit chạy trên máy dev/VPS (#64, #81); khi đó thiếu cấu hình LiveKit nên dừng lúc khởi động.
/// <summary>
/// Cổng phòng gọi tạm khi chưa cấu hình LiveKit (mục <c>LiveKit</c> trống): không cấp được token thật, chỉ để chạy máy trạng thái
/// cuộc gọi và giao diện trong môi trường dev.
/// </summary>
public sealed class PhongGoiTam(ILogger<PhongGoiTam> logger, TimeProvider timeProvider) : IPhongGoi
{
    public bool DoiChieuDuoc => false;

    public Task<ThongTinVaoPhong> TaoThongTinVaoAsync(Guid phongId, Guid taiKhoanId, TimeSpan hanSong, CancellationToken ct = default)
    {
        logger.LogWarning("LiveKit chưa cấu hình: không cấp được token vào phòng {PhongId}.", phongId);
        return Task.FromResult(new ThongTinVaoPhong(string.Empty, string.Empty, timeProvider.GetUtcNow().UtcDateTime + hanSong));
    }

    public Task DongPhongAsync(Guid phongId, CancellationToken ct = default) => Task.CompletedTask;

    public Task<IReadOnlyCollection<Guid>> LayDanhSachPhongAsync(CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyCollection<Guid>>([]);

    public Task<IReadOnlyCollection<Guid>> LayNguoiTrongPhongAsync(Guid phongId, CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyCollection<Guid>>([]);

    public Task DuoiKhoiPhongAsync(Guid phongId, Guid taiKhoanId, CancellationToken ct = default) => Task.CompletedTask;
}
