namespace GymBase.Entities.Biz;

/// <summary>Cảm xúc một người thả vào một tin. Khóa chính kép (tin_nhan_id, tai_khoan_id): mỗi người một cảm xúc mỗi tin.</summary>
public sealed class cam_xuc_tin_nhan
{
    public Guid tin_nhan_id { get; set; }

    public Guid tai_khoan_id { get; set; }

    /// <summary>Một biểu tượng trong bộ cố định.</summary>
    public string cam_xuc { get; set; } = string.Empty;

    public DateTime ngay_tao { get; set; }
}
