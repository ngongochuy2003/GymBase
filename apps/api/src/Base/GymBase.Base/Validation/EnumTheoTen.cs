namespace GymBase.Base.Validation;

/// <summary>
/// Đọc enum từ chuỗi client gửi, chỉ nhận đúng tên thành viên. <c>Enum.TryParse</c> còn nhận cả số (<c>"1"</c>, <c>"99"</c>), nên
/// giá trị lạ lọt xuống tới database.
/// </summary>
public static class EnumTheoTen
{
    public static bool Doc<TEnum>(string? giaTri, bool ignoreCase, out TEnum ketQua) where TEnum : struct, Enum
    {
        var gon = giaTri?.Trim();
        var kieuSo = ignoreCase ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal;
        foreach (var (ten, thanhVien) in Enum.GetNames<TEnum>().Zip(Enum.GetValues<TEnum>()))
        {
            if (string.Equals(ten, gon, kieuSo))
            {
                ketQua = thanhVien;
                return true;
            }
        }

        ketQua = default;
        return false;
    }
}
