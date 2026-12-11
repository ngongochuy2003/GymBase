using GymBase.Base.Entities;
using GymBase.Entities.Biz.Enums;

namespace GymBase.Entities.Biz;

/// <summary>Lời mời kết bạn và quan hệ bạn bè. Khác <see cref="theo_doi"/>: cần người nhận đồng ý.</summary>
public sealed class ket_ban : BaseEntity
{
    public Guid nguoi_gui_id { get; set; }

    public Guid nguoi_nhan_id { get; set; }

    public TrangThaiKetBan trang_thai { get; set; }

    public DateTime ngay_gui { get; set; }

    /// <summary>Lúc chấp nhận hoặc từ chối (UTC).</summary>
    public DateTime? ngay_phan_hoi { get; set; }

    public DateTime? ngay_huy_ket_ban { get; set; }
}
