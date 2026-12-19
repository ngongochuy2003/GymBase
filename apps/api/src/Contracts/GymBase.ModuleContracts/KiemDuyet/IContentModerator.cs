namespace GymBase.ModuleContracts.KiemDuyet;

/// <summary>Kết quả phân tích ảnh hoặc video trả về từ dịch vụ AI kiểm duyệt nội bộ.</summary>
public sealed record KetQuaQuetAiDto(
    double DiemToiDa,
    string QuyetDinh,
    string MucUuTien,
    string? MaLyDo,
    int? ChieuRong,
    int? ChieuCao,
    double? ThoiLuongGiay,
    string? MocThoiGianGanCoJson,
    string ModelVersion,
    string PolicyVersion);

/// <summary>
/// Adapter trừu tượng hóa công cụ AI kiểm duyệt ảnh/video.
/// V1 gọi dịch vụ Python nội bộ (Falconsai + FFmpeg CPU); sau này có thể đổi sang ONNX hoặc kết hợp thêm model khác.
/// </summary>
public interface IContentModerator
{
    Task<KetQuaQuetAiDto> BLQuetAnhAsync(Stream noiDung, string tenTep, string loaiMime, CancellationToken ct = default);

    Task<KetQuaQuetAiDto> BLQuetVideoAsync(Stream noiDung, string tenTep, string loaiMime, CancellationToken ct = default);
}
