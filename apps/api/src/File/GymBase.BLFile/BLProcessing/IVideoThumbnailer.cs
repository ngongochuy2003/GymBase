namespace GymBase.BLFile.BLProcessing;

/// <summary>Không lấy được khung hình (thiếu ffmpeg, video hỏng, quá thời gian). Video vẫn xem được, chỉ thiếu ảnh xem trước.</summary>
public sealed class VideoThumbnailException(string message, Exception? inner = null) : Exception(message, inner);

public interface IVideoThumbnailer
{
    /// <summary>Lấy khung hình đầu của video thành ảnh JPEG, cạnh dài tối đa <paramref name="canhDaiPx"/>.</summary>
    /// <exception cref="VideoThumbnailException">Không lấy được khung hình.</exception>
    Task<byte[]> LayKhungHinhAsync(Stream video, int canhDaiPx, CancellationToken ct = default);
}
