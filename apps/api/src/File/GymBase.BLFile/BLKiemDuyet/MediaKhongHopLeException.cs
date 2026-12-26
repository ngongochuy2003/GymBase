namespace GymBase.BLFile.BLKiemDuyet;

/// <summary>Lỗi tệp vi phạm điều kiện kỹ thuật khi giải mã ở AI service (file hỏng, vượt 30s, vượt 720p, sai định dạng).</summary>
public sealed class MediaKhongHopLeException(string code, string message) : Exception(message)
{
    public string Code { get; } = code;
}
