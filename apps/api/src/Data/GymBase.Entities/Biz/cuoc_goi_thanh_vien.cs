using GymBase.Entities.Biz.Enums;

namespace GymBase.Entities.Biz;

/// <summary>Một người trong cuộc gọi. Khóa chính kép (cuoc_goi_id, tai_khoan_id).</summary>
public sealed class cuoc_goi_thanh_vien
{
    public Guid cuoc_goi_id { get; set; }

    public Guid tai_khoan_id { get; set; }

    public TrangThaiThanhVienCuocGoi trang_thai { get; set; }

    /// <summary>Thiết bị đã bấm nghe; không có khóa ngoại (thiết bị có thể bị xóa sau đó).</summary>
    public Guid? thiet_bi_id { get; set; }

    public DateTime? ngay_vao { get; set; }

    public DateTime? ngay_roi { get; set; }

    /// <summary>Lúc phòng báo người này đứt kết nối ngoài ý muốn (webhook, #74).</summary>
    public DateTime? mat_ket_noi_luc { get; set; }
}
