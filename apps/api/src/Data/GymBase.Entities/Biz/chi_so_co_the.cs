using GymBase.Base.Entities;

using GymBase.Entities.Biz.Enums;

namespace GymBase.Entities.Biz;

/// <summary>
/// Cân nặng, chiều cao và chỉ số cơ thể. Không chia sẻ mặc định cho mọi PT, chỉ xét chia sẻ khi gắn lo_trinh_thanh_vien_id.
/// </summary>
public sealed class chi_so_co_the : BaseEntity
{
    /// <summary>Chủ sở hữu chỉ số.</summary>
    public Guid hoc_vien_id { get; set; }

    /// <summary>Số đo thuộc lộ trình nào; null là học viên tự ghi.</summary>
    public Guid? lo_trinh_thanh_vien_id { get; set; }

    /// <summary>Nhiệm vụ cân hoặc chụp ảnh mà lần ghi này hoàn thành.</summary>
    public Guid? lich_nhiem_vu_id { get; set; }

    /// <summary>Mặc định riêng tư; học viên tự quyết PT có được xem ảnh không.</summary>
    public CheDoXemAnh che_do_xem_anh { get; set; } = CheDoXemAnh.rieng_tu;

    public DateTime ngay_do { get; set; }

    public decimal? can_nang_kg { get; set; }

    public decimal? chieu_cao_cm { get; set; }

    /// <summary>Từ 0 đến 100.</summary>
    public decimal? ty_le_mo_pct { get; set; }

    public string? ghi_chu { get; set; }

    /// <summary>Ai tạo bản ghi.</summary>
    public Guid nguoi_nhap_id { get; set; }

    public DateTime ngay_tao { get; set; }
}
