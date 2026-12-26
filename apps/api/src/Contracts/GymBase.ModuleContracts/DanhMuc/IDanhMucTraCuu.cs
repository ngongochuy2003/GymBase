namespace GymBase.ModuleContracts.DanhMuc;

/// <summary>
/// Tra cứu danh mục cho nhóm khác (BLBiz cần kiểm tra mã trước khi lưu hồ sơ) mà không phải tham chiếu BLDI.
/// Hiện thực nằm ở BLDI và được host đăng ký.
/// </summary>
public interface IDanhMucTraCuu
{
    /// <summary>True nếu cặp (<paramref name="maDinhDanh"/>, <paramref name="ma"/>) tồn tại và đang dùng (<c>tinh_trang = 1</c>).</summary>
    Task<bool> BLKiemTraDangDungAsync(string maDinhDanh, string ma, CancellationToken cancellationToken);

    /// <summary>ID của mục đang dùng mang cặp (loại, mã); null nếu không có.</summary>
    Task<Guid?> BLTimIdDangDungAsync(string maDinhDanh, string ma, CancellationToken cancellationToken);

    /// <summary>Mã của mục theo ID, kể cả mục đã ngừng dùng (dữ liệu cũ vẫn phải đọc được); null nếu không có.</summary>
    Task<string?> BLTimMaTheoIdAsync(Guid id, CancellationToken cancellationToken);

    /// <summary>ID của mục đang dùng và các mục con trực tiếp của nó.</summary>
    Task<IReadOnlyList<Guid>> BLLayIdVaConDangDungAsync(
        string maDinhDanh,
        string ma,
        CancellationToken cancellationToken);

    /// <summary>Tên đầy đủ (như <see cref="BLTimTenDayDuTheoIdAsync"/>) của nhiều mục trong ít truy vấn; mục không có thì vắng mặt.</summary>
    Task<IReadOnlyDictionary<Guid, string>> BLLayTenDayDuAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken);

    /// <summary>Mã sang tên của cả một loại danh mục ngắn (ví dụ <c>chuyen_mon_pt</c>), gồm cả mục đã ngừng dùng.</summary>
    Task<IReadOnlyDictionary<string, string>> BLLayTenTheoMaAsync(string maDinhDanh, CancellationToken cancellationToken);

    /// <summary>Tên hiển thị đầy đủ (gồm tên cấp trên nếu có, ví dụ "Hà Nội · Ba Đình").</summary>
    Task<string?> BLTimTenDayDuTheoIdAsync(Guid id, CancellationToken cancellationToken);

    /// <summary>Mã của mục cấp trên (ví dụ mã tỉnh/thành của một phường/xã); null nếu mục là cấp cao nhất.</summary>
    Task<string?> BLTimMaCapTrenTheoIdAsync(Guid id, CancellationToken cancellationToken) =>
        Task.FromResult<string?>(null);
}
