using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace GymBase.Base.Validation;

/// <summary>Chữ người dùng nhập: phát hiện chữ chỉ gồm ký tự vô hình và gom về một dòng.</summary>
public static partial class ChuNhap
{
    /// <summary>Có ít nhất một ký tự nhìn thấy được (chữ, số, dấu, emoji); khoảng trắng và ký tự vô hình như U+200B không tính.</summary>
    public static bool CoChu(string? chu) =>
        chu is not null && chu.EnumerateRunes().Any(r => !Rune.IsWhiteSpace(r) && Rune.GetUnicodeCategory(r) is not (
            UnicodeCategory.Control or UnicodeCategory.Format or UnicodeCategory.NonSpacingMark or UnicodeCategory.EnclosingMark));

    /// <summary>Xuống dòng và ký tự điều khiển thành một khoảng trắng, cắt hai đầu.</summary>
    public static string MotDong(string chu) => KyTuDieuKhien().Replace(chu, " ").Trim();

    [GeneratedRegex(@"\s*\p{Cc}[\s\p{Cc}]*")]
    private static partial Regex KyTuDieuKhien();
}
