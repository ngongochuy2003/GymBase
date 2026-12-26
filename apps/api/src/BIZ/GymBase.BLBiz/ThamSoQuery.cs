using GymBase.Base.Exceptions;

namespace GymBase.BLBiz;

/// <summary>Đọc tham số lọc dạng chuỗi từ query string.</summary>
internal static class ThamSoQuery
{
    /// <summary>Trống thì null; khác tên thành viên enum thì báo lỗi thay vì lặng lẽ bỏ bộ lọc.</summary>
    /// <exception cref="ValidationFailedException">Giá trị không có trong enum.</exception>
    public static TEnum? DocEnum<TEnum>(string? giaTri, string ten) where TEnum : struct, Enum
    {
        if (string.IsNullOrWhiteSpace(giaTri))
        {
            return null;
        }

        return Enum.TryParse<TEnum>(giaTri.Trim(), ignoreCase: false, out var ketQua) && Enum.IsDefined(ketQua)
            ? ketQua
            : throw new ValidationFailedException(ten, $"Giá trị '{giaTri}' không hợp lệ.");
    }
}
