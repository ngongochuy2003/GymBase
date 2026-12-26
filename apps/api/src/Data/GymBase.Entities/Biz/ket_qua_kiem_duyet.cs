using GymBase.Base.Entities;
using GymBase.Entities.Biz.Enums;

namespace GymBase.Entities.Biz;

/// <summary>
/// Kết quả kiểm duyệt (của AI hoặc quản trị viên) cho một tệp tin.
/// </summary>
public sealed class ket_qua_kiem_duyet : BaseEntity
{
    public Guid tep_tin_id { get; set; }

    public string model_version { get; set; } = string.Empty;

    public string policy_version { get; set; } = "v1.0";

    /// <summary>Điểm rủi ro cao nhất (0.0 đến 1.0). Với video là max(score) trên các khung đã quét.</summary>
    public double diem_toi_da { get; set; }

    /// <summary>Mã lý do theo nhóm chính sách hoặc kết quả AI.</summary>
    public string? ma_ly_do { get; set; }

    /// <summary>JSON danh sách các mốc thời gian video bị gắn cờ [{ "offset_sec": 3.5, "score": 0.88 }].</summary>
    public string? moc_thoi_gian_gan_co { get; set; }

    public QuyetDinhKiemDuyet quyet_dinh { get; set; }

    /// <summary>Null nếu là quyết định tự động của AI; khác null nếu do quản trị viên quyết định.</summary>
    public Guid? nguoi_duyet_id { get; set; }

    public string? ghi_chu { get; set; }

    public DateTime ngay_duyet { get; set; }
}
