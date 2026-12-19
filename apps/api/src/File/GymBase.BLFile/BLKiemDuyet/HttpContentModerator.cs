using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.Json.Serialization;
using GymBase.ModuleContracts.KiemDuyet;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GymBase.BLFile.BLKiemDuyet;

/// <summary>
/// Cài đặt <see cref="IContentModerator"/> gọi dịch vụ Python nội bộ (<c>services/moderation-ai</c>) qua HTTP có xác thực
/// <c>X-Internal-Api-Key</c>. Không truyền URL công khai cho AI tải để chống SSRF.
/// </summary>
public sealed class HttpContentModerator : IContentModerator, IDisposable
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
    };

    private readonly HttpClient _http;
    private readonly ModerationOptions _options;
    private readonly ILogger<HttpContentModerator> _logger;

    public HttpContentModerator(IOptions<ModerationOptions> options, ILogger<HttpContentModerator> logger)
    {
        _options = options.Value;
        _logger = logger;
        var handler = new SocketsHttpHandler
        {
            PooledConnectionLifetime = TimeSpan.FromMinutes(5),
        };
        _http = new HttpClient(handler)
        {
            BaseAddress = new Uri(_options.ServiceUrl.TrimEnd('/') + "/"),
            Timeout = Timeout.InfiniteTimeSpan,
        };
    }

    public Task<KetQuaQuetAiDto> BLQuetAnhAsync(Stream noiDung, string tenTep, string loaiMime, CancellationToken ct = default) =>
        GuiYeuCauAsync("internal/moderate/image", noiDung, tenTep, loaiMime, TimeSpan.FromSeconds(_options.ImageTimeoutSeconds), ct);

    public Task<KetQuaQuetAiDto> BLQuetVideoAsync(Stream noiDung, string tenTep, string loaiMime, CancellationToken ct = default) =>
        GuiYeuCauAsync("internal/moderate/video", noiDung, tenTep, loaiMime, TimeSpan.FromSeconds(_options.VideoTimeoutSeconds), ct);

    private async Task<KetQuaQuetAiDto> GuiYeuCauAsync(
        string path, Stream noiDung, string tenTep, string loaiMime, TimeSpan timeout, CancellationToken ct)
    {
        using var cts = CancellationTokenSource.CreateLinkedTokenSource(ct);
        cts.CancelAfter(timeout);

        using var form = new MultipartFormDataContent();
        using var streamContent = new StreamContent(noiDung);
        streamContent.Headers.ContentType = MediaTypeHeaderValue.Parse(loaiMime);
        form.Add(streamContent, "file", string.IsNullOrWhiteSpace(tenTep) ? "media" : tenTep);

        using var req = new HttpRequestMessage(HttpMethod.Post, path) { Content = form };
        req.Headers.Add("X-Internal-Api-Key", _options.InternalApiKey);

        using var resp = await _http.SendAsync(req, HttpCompletionOption.ResponseHeadersRead, cts.Token);
        var body = await resp.Content.ReadAsStringAsync(cts.Token);

        if (resp.StatusCode == HttpStatusCode.UnprocessableEntity)
        {
            var err = TryParseValidationError(body);
            throw new MediaKhongHopLeException(err.Code, err.Message);
        }

        if (!resp.IsSuccessStatusCode)
        {
            _logger.LogWarning("Dịch vụ moderation-ai trả về HTTP {Status} cho {Path}: {Body}", (int)resp.StatusCode, path, body);
            throw new HttpRequestException($"Dịch vụ kiểm duyệt AI trả về lỗi HTTP {(int)resp.StatusCode}.");
        }

        var raw = JsonSerializer.Deserialize<ModerationAiResponse>(body, JsonOptions)
            ?? throw new InvalidOperationException("Phản hồi JSON từ moderation-ai rỗng.");

        var flaggedJson = raw.FlaggedOffsets is { Count: > 0 }
            ? JsonSerializer.Serialize(raw.FlaggedOffsets)
            : null;

        return new KetQuaQuetAiDto(
            DiemToiDa: raw.ScoreMax,
            QuyetDinh: raw.Decision,
            MucUuTien: raw.Priority,
            MaLyDo: raw.ReasonCode,
            ChieuRong: raw.Width,
            ChieuCao: raw.Height,
            ThoiLuongGiay: raw.DurationSec,
            MocThoiGianGanCoJson: flaggedJson,
            ModelVersion: raw.ModelVersion,
            PolicyVersion: raw.PolicyVersion);
    }

    private static (string Code, string Message) TryParseValidationError(string body)
    {
        try
        {
            using var doc = JsonDocument.Parse(body);
            if (doc.RootElement.TryGetProperty("detail", out var detail) && detail.ValueKind == JsonValueKind.Object)
            {
                var code = detail.TryGetProperty("code", out var c) ? c.GetString() : null;
                var msg = detail.TryGetProperty("message", out var m) ? m.GetString() : null;
                return (code ?? "MEDIA_INVALID", msg ?? "Tệp không hợp lệ.");
            }
        }
        catch
        {
            // Bỏ qua lỗi parse JSON
        }

        return ("MEDIA_INVALID", "Tệp không hợp lệ hoặc vượt quá giới hạn kỹ thuật.");
    }

    public void Dispose() => _http.Dispose();

    private sealed class ModerationAiResponse
    {
        [JsonPropertyName("score_max")]
        public double ScoreMax { get; set; }

        [JsonPropertyName("decision")]
        public string Decision { get; set; } = "REVIEW";

        [JsonPropertyName("priority")]
        public string Priority { get; set; } = "normal";

        [JsonPropertyName("reason_code")]
        public string? ReasonCode { get; set; }

        [JsonPropertyName("width")]
        public int? Width { get; set; }

        [JsonPropertyName("height")]
        public int? Height { get; set; }

        [JsonPropertyName("duration_sec")]
        public double? DurationSec { get; set; }

        [JsonPropertyName("flagged_offsets")]
        public List<FlaggedOffsetItem>? FlaggedOffsets { get; set; }

        [JsonPropertyName("model_version")]
        public string ModelVersion { get; set; } = string.Empty;

        [JsonPropertyName("policy_version")]
        public string PolicyVersion { get; set; } = "v1.0";
    }

    private sealed class FlaggedOffsetItem
    {
        [JsonPropertyName("offset_sec")]
        public double OffsetSec { get; set; }

        [JsonPropertyName("score")]
        public double Score { get; set; }
    }
}
