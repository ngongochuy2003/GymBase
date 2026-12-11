namespace GymBase.DLBiz.Contract.DLChanTaiKhoan;

public interface IChanTaiKhoanRepository
{
    Task<bool> DLExistsAsync(Guid nguoiChanId, Guid nguoiBiChanId, CancellationToken cancellationToken);

    /// <summary>Kiểm tra một trong hai bên đã chặn bên kia hay chưa.</summary>
    Task<bool> DLExistsHaiChieuAsync(Guid taiKhoanA, Guid taiKhoanB, CancellationToken cancellationToken);

    Task DLInsertIfNotExistsAsync(
        Guid nguoiChanId,
        Guid nguoiBiChanId,
        DateTime ngayChan,
        CancellationToken cancellationToken);

    Task<bool> DLDeleteAsync(Guid nguoiChanId, Guid nguoiBiChanId, CancellationToken cancellationToken);

    Task<IReadOnlyList<Guid>> DLGetDaChanIdsAsync(Guid nguoiChanId, CancellationToken cancellationToken);
}
