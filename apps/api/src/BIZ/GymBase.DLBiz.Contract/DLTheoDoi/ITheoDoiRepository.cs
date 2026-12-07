namespace GymBase.DLBiz.Contract.DLTheoDoi;

public interface ITheoDoiRepository
{
    Task<bool> DLExistsAsync(Guid nguoiTheoDoiId, Guid nguoiDuocTheoDoiId, CancellationToken cancellationToken);

    /// <summary>Thêm dòng theo dõi nếu chưa tồn tại (idempotent).</summary>
    Task DLInsertIfNotExistsAsync(
        Guid nguoiTheoDoiId,
        Guid nguoiDuocTheoDoiId,
        DateTime ngayTheoDoi,
        CancellationToken cancellationToken);

    Task<bool> DLDeleteAsync(Guid nguoiTheoDoiId, Guid nguoiDuocTheoDoiId, CancellationToken cancellationToken);

    /// <summary>Xóa quan hệ theo dõi theo cả hai chiều giữa hai tài khoản.</summary>
    Task DLDeleteHaiChieuAsync(Guid taiKhoanA, Guid taiKhoanB, CancellationToken cancellationToken);

    /// <summary>Danh sách ID các tài khoản mà <paramref name="taiKhoanId"/> đang theo dõi.</summary>
    Task<IReadOnlyList<Guid>> DLGetDangTheoDoiIdsAsync(Guid taiKhoanId, CancellationToken cancellationToken);

    /// <summary>Danh sách ID các tài khoản đang theo dõi <paramref name="taiKhoanId"/>.</summary>
    Task<IReadOnlyList<Guid>> DLGetNguoiTheoDoiIdsAsync(Guid taiKhoanId, CancellationToken cancellationToken);
}
