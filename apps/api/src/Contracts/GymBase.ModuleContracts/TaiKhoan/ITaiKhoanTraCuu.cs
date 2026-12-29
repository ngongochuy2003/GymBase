namespace GymBase.ModuleContracts.TaiKhoan;

/// <summary>Thông tin tài khoản mà màn quản trị của nhóm khác cần hiển thị.</summary>
public sealed record TaiKhoanTomTat(Guid Id, string HoTen, string? Email, string VaiTro, bool DangHoatDong, DateTime NgayTao, bool DaXoa = false);

/// <summary>Số liệu tài khoản cho trang tổng quan. <paramref name="MoiTheoNgay"/> chỉ có những ngày phát sinh, tính theo giờ Việt Nam.</summary>
public sealed record ThongKeTaiKhoan(
    int Tong,
    int BiKhoa,
    int QuanTri,
    int DungGanDay,
    IReadOnlyDictionary<DateOnly, int> MoiTheoNgay);

/// <summary>Đọc dữ liệu tài khoản cho nhóm Biz, ThongBao (không được đọc entity của nhóm Auth). Hiện thực nằm ở BLAuth.</summary>
public interface ITaiKhoanTraCuu
{
    /// <summary>Tóm tắt nhiều tài khoản; tài khoản không còn thì vắng mặt.</summary>
    Task<IReadOnlyDictionary<Guid, TaiKhoanTomTat>> BLLayTomTatAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken);

    /// <summary>
    /// Id người dùng thường (không phải Admin) đang hoạt động, sắp theo Id, bắt đầu sau <paramref name="sauId"/>; dùng để duyệt hết
    /// tài khoản theo lô.
    /// </summary>
    Task<IReadOnlyList<Guid>> BLLayIdDangHoatDongAsync(Guid? sauId, int soLuong, CancellationToken cancellationToken);

    /// <param name="tuNgay">Đếm tài khoản mới từ mốc này (UTC).</param>
    /// <param name="dungTu">Tài khoản có phiên đăng nhập hoạt động từ mốc này (UTC) được tính là đang dùng.</param>
    Task<ThongKeTaiKhoan> BLThongKeAsync(DateTime tuNgay, DateTime dungTu, CancellationToken cancellationToken);
}
