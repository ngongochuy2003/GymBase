using GymBase.Base.Crud;
using GymBase.Entities.Auth;

namespace GymBase.DLAuth.Contract.DLTaiKhoan;

/// <summary>
/// Truy cập dữ liệu người dùng. CRUD lấy từ <see cref="IBaseRepository{TEntity}"/>; tìm kiếm khớp
/// tên đăng nhập, họ tên, email, số điện thoại. Truy vấn riêng của người dùng thêm vào đây.
/// </summary>
public interface ITaiKhoanRepository : IBaseRepository<tai_khoan>
{
    /// <summary>
    /// Đã có người dùng với tên đăng nhập này chưa; so khớp không phân biệt
    /// hoa thường, giống collation mặc định của MySQL.
    /// </summary>
    Task<bool> DLExistsByTenDangNhapAsync(string tenDangNhap, CancellationToken cancellationToken);

    /// <summary>
    /// Đã có người dùng khác (không phải <paramref name="exceptId"/>) dùng email này chưa. Email đã chuẩn hóa chữ thường.
    /// </summary>
    Task<bool> DLExistsByEmailAsync(string email, Guid? exceptId, CancellationToken cancellationToken);

    /// <summary>Người dùng theo email đã chuẩn hóa chữ thường; null nếu không có.</summary>
    Task<tai_khoan?> DLFindByEmailAsync(string email, CancellationToken cancellationToken);

    /// <summary>Nhiều tài khoản theo Id; Id không có thì vắng mặt.</summary>
    Task<IReadOnlyList<tai_khoan>> DLFindByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken);

    /// <summary>Id tài khoản đang hoạt động có vai trò cho trước, sắp theo Id tăng dần, sau <paramref name="sauId"/>.</summary>
    Task<IReadOnlyList<Guid>> DLGetIdDangHoatDongAsync(string vaiTro, Guid? sauId, int soLuong, CancellationToken cancellationToken);

    /// <summary>Id tài khoản bị khóa, thêm cả Admin khi <paramref name="gomAdmin"/>.</summary>
    Task<IReadOnlyList<Guid>> DLGetIdBiKhoaAsync(bool gomAdmin, CancellationToken cancellationToken);

    Task<SoLieuTaiKhoan> DLCountTongHopAsync(CancellationToken cancellationToken);

    /// <summary>Số tài khoản người dùng (không tính Admin) tạo từ <paramref name="tuNgay"/> (UTC), gộp theo ngày giờ Việt Nam; ngày không có thì vắng mặt.</summary>
    Task<IReadOnlyDictionary<DateOnly, int>> DLCountMoiTheoNgayAsync(DateTime tuNgay, CancellationToken cancellationToken);

    /// <summary>
    /// Ghi bước TOTP vừa dùng một cách nguyên tử; false nếu bước này (hoặc bước sau nó) đã được dùng.
    /// </summary>
    Task<bool> DLGhiBuocHaiLopAsync(Guid id, long buoc, CancellationToken cancellationToken);
}
