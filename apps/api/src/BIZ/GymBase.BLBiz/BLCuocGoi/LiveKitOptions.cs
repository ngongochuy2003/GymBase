namespace GymBase.BLBiz.BLCuocGoi;

/// <summary>
/// Cấu hình mục <c>LiveKit</c>. Để trống <see cref="ApiKey"/> hoặc <see cref="ApiSecret"/> thì API chạy với cổng phòng gọi tạm
/// (không cấp được token thật). Khóa bí mật đặt bằng user-secrets hoặc biến môi trường, không ghi vào appsettings.
/// </summary>
public sealed class LiveKitOptions
{
    public const string SectionName = "LiveKit";

    /// <summary>Địa chỉ signaling app kết nối, ví dụ <c>wss://live.example.com</c>.</summary>
    public string Url { get; set; } = string.Empty;

    public string ApiKey { get; set; } = string.Empty;

    public string ApiSecret { get; set; } = string.Empty;

    public bool DaCauHinh => !string.IsNullOrWhiteSpace(ApiKey) && !string.IsNullOrWhiteSpace(ApiSecret);
}
