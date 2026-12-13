namespace GymBase.Entities.Biz;

/// <summary>
/// Thành viên của hội thoại và mốc đã đọc. Khóa chính kép (cuoc_tro_chuyen_id, tai_khoan_id).
/// </summary>
public sealed class thanh_vien_cuoc_tro_chuyen
{
    public Guid cuoc_tro_chuyen_id { get; set; }

    public Guid tai_khoan_id { get; set; }

    public DateTime ngay_tham_gia { get; set; }

    /// <summary>Mốc đã xem, dùng tính số tin chưa đọc.</summary>
    public DateTime? ngay_doc_den { get; set; }

    /// <summary>
    /// Lúc rời hoặc bị đưa khỏi hội thoại (UTC); null là còn ở trong. Người đã rời mất quyền xem, nhắn và không nhận sự kiện,
    /// push của hội thoại.
    /// </summary>
    public DateTime? ngay_roi { get; set; }

    /// <summary>
    /// <c>thu_tu_cuoi</c> của hội thoại lúc người này vào: chỉ thấy tin có <c>thu_tu</c> lớn hơn số này. Luôn 0 ở chat 1-1 và
    /// với PT tạo nhóm.
    /// </summary>
    public long thu_tu_vao { get; set; }

    /// <summary>Thành viên đã tắt chuông hội thoại này: tin mới không tạo dòng push cho họ.</summary>
    public bool tat_chuong { get; set; }
}
