namespace GymBase.BLFile.BLKiemDuyet;

/// <summary>Cấu hình kết nối tới dịch vụ kiểm duyệt AI nội bộ và nhịp chạy của <see cref="KiemDuyetWorker"/>.</summary>
public sealed class ModerationOptions
{
    public const string SectionName = "Moderation";

    /// <summary>URL nội bộ của dịch vụ Python moderation-ai (không mở công khai ra Internet).</summary>
    public string ServiceUrl { get; set; } = "http://127.0.0.1:8090";

    /// <summary>Khóa chia sẻ gửi qua header <c>X-Internal-Api-Key</c>.</summary>
    public string InternalApiKey { get; set; } = "dev-moderation-internal-key";

    /// <summary>Timeout gọi AI kiểm duyệt ảnh (giây).</summary>
    public int ImageTimeoutSeconds { get; set; } = 15;

    /// <summary>Timeout gọi AI kiểm duyệt video (giây).</summary>
    public int VideoTimeoutSeconds { get; set; } = 90;

    /// <summary>Bật/tắt worker nền kiểm duyệt. Nên bật khi có dịch vụ moderation-ai chạy kèm.</summary>
    public bool WorkerEnabled { get; set; } = false;

    /// <summary>Nhịp quét hàng đợi job kiểm duyệt (giây).</summary>
    public int WorkerIntervalSeconds { get; set; } = 5;

    /// <summary>Số job lấy mỗi lượt (1–2 để tránh tranh CPU với API/MySQL).</summary>
    public int WorkerBatchSize { get; set; } = 2;

    /// <summary>Thời hạn lease giữ việc (phút); quá hạn mà worker chưa xong thì worker khác thu hồi.</summary>
    public int LeaseMinutes { get; set; } = 5;

    /// <summary>Số lần thử lại tối đa khi AI lỗi kỹ thuật/mạng trước khi chuyển hàng chờ Admin.</summary>
    public int MaxAttempts { get; set; } = 3;
}
