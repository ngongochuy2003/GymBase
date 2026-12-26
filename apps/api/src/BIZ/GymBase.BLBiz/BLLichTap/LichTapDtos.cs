using GymBase.BLBiz.BLLoTrinh;

namespace GymBase.BLBiz.BLLichTap;

/// <summary>Các buổi tập của PT trong một khoảng ngày, xếp theo ngày rồi giờ bắt đầu.</summary>
public sealed record LichTapDto(IReadOnlyList<BuoiLichTapDto> buoi);

/// <summary>
/// Một buổi tập của một lộ trình trong một ngày. <paramref name="dong_id"/> là dòng lịch của buổi (mỗi dòng buổi tập chỉ ứng
/// với đúng một ngày). <paramref name="gio_bat_dau"/> và <paramref name="gio_ket_thuc"/> dạng <c>HH:mm</c> giờ Việt Nam;
/// buổi chưa ghi thời lượng được tính 60 phút, và giờ kết thúc không quá <c>24:00</c>. <paramref name="phien_ban"/> là
/// phiên bản kế hoạch của lộ trình lúc tải lịch, gửi lại khi sửa lịch để biết lịch đã đổi ở nơi khác chưa.
/// <paramref name="bai_tap"/> là các bài của buổi theo thứ tự trong kế hoạch (chưa có ảnh và link).
/// </summary>
public sealed record BuoiLichTapDto(
    DateOnly ngay,
    Guid lo_trinh_id,
    Guid dong_id,
    string ten_lo_trinh,
    string loai_lo_trinh,
    string trang_thai_lo_trinh,
    string ten_buoi,
    string? nhom_co,
    string gio_bat_dau,
    string gio_ket_thuc,
    int thoi_luong_phut,
    int phien_ban,
    IReadOnlyList<BaiTapLichDto> bai_tap,
    IReadOnlyList<NguoiDto> hoc_vien);

/// <summary>Một bài tập trong buổi của lịch: tên, số set và số lần mỗi set (ví dụ <c>8-10 rep</c>).</summary>
public sealed record BaiTapLichDto(string ten, int so_set, string? so_lan);

/// <summary>
/// Dời một buổi tập sang <paramref name="ngay"/> (<c>yyyy-MM-dd</c>) và <paramref name="gio"/> (<c>HH:mm</c>, bội số của
/// 15 phút, từ 05:00, giờ kết thúc không quá 24:00). <paramref name="phien_ban"/> là phiên bản kế hoạch lúc tải lịch.
/// <paramref name="hoan_tac"/> là lần dời ngược về chỗ cũ: giờ cũ có thể có phút lẻ nên không bắt bội số 15 phút và 05:00,
/// nhưng vẫn phải kết thúc trước 24:00. <paramref name="thoi_luong_phut"/> đổi thời lượng của riêng buổi này (1 đến 600);
/// bỏ trống thì giữ thời lượng cũ.
/// </summary>
public sealed record DoiBuoiDto(
    string? ngay, string? gio, int phien_ban, bool hoan_tac = false, int? thoi_luong_phut = null);

/// <summary>
/// Buổi sau khi dời là một dòng lịch mới: <paramref name="dong_id"/> để hoàn tác (dời ngược), <paramref name="phien_ban"/> là
/// phiên bản kế hoạch mới.
/// </summary>
public sealed record BuoiDaDoiDto(Guid dong_id, int phien_ban);
