using GymBase.Base.Entities;
using GymBase.Entities.Biz.Enums;

namespace GymBase.Entities.Biz;

/// <summary>
/// Tin nhắn văn bản hoặc kèm file (qua tep_tin).
/// </summary>
public sealed class tin_nhan : BaseEntity
{
    public Guid cuoc_tro_chuyen_id { get; set; }

    public Guid nguoi_gui_id { get; set; }

    /// <summary>Khóa chống gửi trùng do client sinh. Unique cùng nguoi_gui_id.</summary>
    public Guid ma_tin_nhan_client { get; set; }

    public LoaiTinNhan loai_tin_nhan { get; set; }

    public string? noi_dung { get; set; }

    /// <summary>Tệp đính kèm (<c>tep_tin.Id</c>); null ở tin chỉ có chữ. Đi cùng <see cref="loai_tep"/>.</summary>
    public Guid? tep_tin_id { get; set; }

    public LoaiTepTinNhan? loai_tep { get; set; }

    /// <summary>Tin nhắn được trả lời.</summary>
    public Guid? tra_loi_tin_nhan_id { get; set; }

    /// <summary>Vị trí tin trong hội thoại, liên tục từ 1 và không đổi. Unique cùng cuoc_tro_chuyen_id.</summary>
    public long thu_tu { get; set; }

    /// <summary>Số của lần đổi cuối (lúc tạo bằng thu_tu); tải bù lấy các tin có số lớn hơn mốc của app.</summary>
    public long thu_tu_thay_doi { get; set; }

    /// <summary>Cuộc gọi mà dòng này ghi lại (loại <c>cuoc_goi</c>); null ở tin thường. Unique.</summary>
    public Guid? cuoc_goi_id { get; set; }

    /// <summary>Lúc server ghi nhận (UTC).</summary>
    public DateTime ngay_gui { get; set; }

    /// <summary>Lúc tin nhắn bị ẩn hoặc xóa theo nghiệp vụ; null là còn hiển thị. Không có query filter nên service phải lọc.</summary>
    public DateTime? ngay_xoa { get; set; }
}
