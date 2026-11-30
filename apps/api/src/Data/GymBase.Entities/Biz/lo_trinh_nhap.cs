using GymBase.Base.Entities;

namespace GymBase.Entities.Biz;

/// <summary>Form tạo lộ trình đang điền dở, mỗi người một nháp. Chưa phải lộ trình nên học viên không thấy.</summary>
public sealed class lo_trinh_nhap : BaseAuditableEntity
{
    public Guid nguoi_tao_id { get; set; }

    /// <summary>JSON cả form; database không kiểm nội dung.</summary>
    public string du_lieu { get; set; } = "{}";
}
