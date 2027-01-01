using System.Globalization;
using GymBase.Base.Exceptions;
using GymBase.Base.Validation;

namespace GymBase.BLBiz;

/// <summary>Đọc tham số lọc dạng chuỗi từ query string.</summary>
internal static class ThamSoQuery
{
    // Ngoài khoảng này không có lộ trình nào; chặn sớm để cộng trừ ngày và giờ UTC không tràn kiểu DateOnly, DateTime.
    private const int NamNhoNhat = 2000;
    private const int NamLonNhat = 3000;

    /// <summary>Trống thì null; sai dạng <paramref name="dang"/> hoặc năm vô lý thì báo <paramref name="cauLoi"/>.</summary>
    /// <exception cref="ValidationFailedException">Không đọc được ngày.</exception>
    public static DateOnly? DocNgay(string? giaTri, string ten, string dang = "yyyy-MM-dd", string cauLoi = "Ngày dạng yyyy-MM-dd.")
    {
        if (string.IsNullOrWhiteSpace(giaTri))
        {
            return null;
        }

        return DateOnly.TryParseExact(giaTri, dang, CultureInfo.InvariantCulture, DateTimeStyles.None, out var ngay)
            && ngay.Year is >= NamNhoNhat and <= NamLonNhat
                ? ngay
                : throw new ValidationFailedException(ten, cauLoi);
    }

    /// <summary>Trống thì null; khác tên thành viên enum thì báo lỗi thay vì lặng lẽ bỏ bộ lọc.</summary>
    /// <exception cref="ValidationFailedException">Giá trị không có trong enum.</exception>
    public static TEnum? DocEnum<TEnum>(string? giaTri, string ten) where TEnum : struct, Enum
    {
        if (string.IsNullOrWhiteSpace(giaTri))
        {
            return null;
        }

        return EnumTheoTen.Doc<TEnum>(giaTri, ignoreCase: false, out var ketQua)
            ? ketQua
            : throw new ValidationFailedException(ten, $"Giá trị '{giaTri}' không hợp lệ.");
    }
}
