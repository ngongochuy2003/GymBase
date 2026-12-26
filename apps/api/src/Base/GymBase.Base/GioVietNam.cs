namespace GymBase.Base;

/// <summary>Đổi giữa UTC và ngày theo giờ Việt Nam (UTC+7, không có giờ mùa hè) cho báo cáo theo ngày.</summary>
public static class GioVietNam
{
    public const int LechGio = 7;

    /// <summary>Ngày Việt Nam của một mốc UTC.</summary>
    public static DateOnly NgayCua(DateTime utc) => DateOnly.FromDateTime(utc.AddHours(LechGio));

    /// <summary>Mốc UTC lúc 0 giờ Việt Nam của ngày.</summary>
    public static DateTime DauNgayUtc(DateOnly ngay) =>
        DateTime.SpecifyKind(ngay.ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc).AddHours(-LechGio);
}
