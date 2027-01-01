namespace GymBase.BLBiz.BLKiemDuyet;

/// <summary>
/// Câu lý do báo cho tác giả khi ảnh, video của bài không được duyệt. Mã kỹ thuật (tệp hỏng, quá lớn, quá dài…) do dịch vụ
/// <c>services/moderation-ai</c> trả; các mã còn lại là nội dung vi phạm.
/// </summary>
internal static class LyDoTuChoiTep
{
    private const string ViPham = "Ảnh hoặc video trong bài vi phạm tiêu chuẩn cộng đồng.";
    private const string AnhHong = "Ảnh trong bài bị hỏng hoặc không đọc được. Hãy chọn ảnh khác.";
    private const string AnhQuaLon = "Ảnh trong bài vượt quá kích thước cho phép. Hãy chọn ảnh nhỏ hơn.";
    private const string AnhSaiDinhDang = "Định dạng ảnh trong bài chưa được hỗ trợ. Hãy dùng ảnh JPEG, PNG hoặc WebP tĩnh.";
    private const string VideoHong = "Video trong bài bị hỏng hoặc không đọc được. Hãy chọn video khác.";

    private static readonly Dictionary<string, string> KyThuat = new(StringComparer.OrdinalIgnoreCase)
    {
        ["MEDIA_INVALID"] = "Ảnh hoặc video trong bài không hợp lệ hoặc vượt quá giới hạn kỹ thuật.",
        ["EMPTY_FILE"] = "Ảnh hoặc video trong bài là tệp rỗng. Hãy chọn tệp khác.",
        ["IMAGE_TOO_LARGE"] = AnhQuaLon,
        ["IMAGE_SIDE_TOO_LARGE"] = AnhQuaLon,
        ["IMAGE_PIXELS_TOO_LARGE"] = AnhQuaLon,
        ["IMAGE_DECOMPRESSION_BOMB"] = AnhQuaLon,
        ["UNSUPPORTED_IMAGE_FORMAT"] = AnhSaiDinhDang,
        ["ANIMATED_IMAGE_NOT_SUPPORTED"] = AnhSaiDinhDang,
        ["INVALID_IMAGE_DIMENSIONS"] = AnhHong,
        ["CORRUPT_IMAGE"] = AnhHong,
        ["VIDEO_TOO_LONG"] = "Video trong bài dài quá thời lượng cho phép. Hãy cắt ngắn rồi đăng lại.",
        ["VIDEO_TOO_LARGE"] = "Video trong bài vượt quá dung lượng cho phép. Hãy chọn video nhẹ hơn.",
        ["VIDEO_RESOLUTION_TOO_HIGH"] = "Video trong bài có độ phân giải quá cao. Hãy giảm độ phân giải rồi đăng lại.",
        ["UNSUPPORTED_VIDEO_FORMAT"] = "Định dạng video trong bài chưa được hỗ trợ. Hãy chọn video khác.",
        ["VIDEO_PROBE_TIMEOUT"] = VideoHong,
        ["VIDEO_DECODE_TIMEOUT"] = VideoHong,
        ["VIDEO_DECODE_FAILED"] = VideoHong,
        ["VIDEO_NO_FRAMES"] = VideoHong,
        ["CORRUPT_VIDEO"] = VideoHong,
        ["NO_VIDEO_STREAM"] = VideoHong,
        ["UNKNOWN_VIDEO_DURATION"] = VideoHong,
        ["INVALID_VIDEO_METADATA"] = VideoHong,
    };

    public static string Cau(string? maLyDo) =>
        maLyDo is not null && KyThuat.TryGetValue(maLyDo, out var cau) ? cau : ViPham;
}
