using System.ComponentModel;
using System.Diagnostics;
using GymBase.BLFile.BLStorage;
using Microsoft.Extensions.Options;

namespace GymBase.BLFile.BLProcessing;

/// <summary>Lấy khung hình video bằng chương trình ffmpeg (cần có trong PATH hoặc <c>Storage:FfmpegPath</c>).</summary>
public sealed class FfmpegVideoThumbnailer(IOptions<StorageOptions> options) : IVideoThumbnailer
{
    public async Task<byte[]> LayKhungHinhAsync(Stream video, int canhDaiPx, CancellationToken ct = default)
    {
        var cauHinh = options.Value;
        var thuMuc = Path.Combine(Path.GetTempPath(), $"gymbase-video-{Guid.NewGuid():N}");
        Directory.CreateDirectory(thuMuc);
        try
        {
            var vao = Path.Combine(thuMuc, "in.bin");
            await using (var tep = File.Create(vao))
            {
                await video.CopyToAsync(tep, ct);
            }

            var ra = Path.Combine(thuMuc, "out.jpg");
            // Thử giây 0,5 (tránh khung đen đầu video); video ngắn hơn thì lấy khung đầu.
            foreach (var giay in new[] { "0.5", "0" })
            {
                await ChayAsync(cauHinh, vao, ra, giay, canhDaiPx, ct);
                if (File.Exists(ra) && new FileInfo(ra).Length > 0)
                {
                    return await File.ReadAllBytesAsync(ra, ct);
                }
            }

            throw new VideoThumbnailException("ffmpeg không tạo được khung hình.");
        }
        finally
        {
            try
            {
                Directory.Delete(thuMuc, recursive: true);
            }
            catch (IOException)
            {
                // Dọn thư mục tạm không được thì bỏ qua.
            }
        }
    }

    private static async Task ChayAsync(StorageOptions cauHinh, string vao, string ra, string giay, int canhDaiPx, CancellationToken ct)
    {
        var info = new ProcessStartInfo(cauHinh.FfmpegPath)
        {
            RedirectStandardError = true,
            RedirectStandardOutput = true,
            UseShellExecute = false,
        };
        foreach (var a in new[]
                 {
                     "-y", "-loglevel", "error", "-ss", giay, "-i", vao, "-frames:v", "1",
                     "-vf", $"scale='min({canhDaiPx},iw)':-2", "-q:v", "4", ra,
                 })
        {
            info.ArgumentList.Add(a);
        }

        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(TimeSpan.FromSeconds(Math.Max(1, cauHinh.VideoXemTruocTimeoutSeconds)));
        Process process;
        try
        {
            process = Process.Start(info) ?? throw new VideoThumbnailException("Không chạy được ffmpeg.");
        }
        catch (Win32Exception ex)
        {
            throw new VideoThumbnailException($"Không tìm thấy ffmpeg ({cauHinh.FfmpegPath}).", ex);
        }

        using (process)
        {
            try
            {
                var loi = process.StandardError.ReadToEndAsync(timeout.Token);
                await process.WaitForExitAsync(timeout.Token);
                await loi;
            }
            catch (OperationCanceledException) when (!ct.IsCancellationRequested)
            {
                process.Kill(entireProcessTree: true);
                throw new VideoThumbnailException("ffmpeg quá thời gian.");
            }
            catch (OperationCanceledException)
            {
                process.Kill(entireProcessTree: true);
                throw;
            }
        }
    }
}
