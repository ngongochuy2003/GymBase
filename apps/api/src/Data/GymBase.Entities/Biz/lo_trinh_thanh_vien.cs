using GymBase.Base.Entities;
using GymBase.Entities.Biz.Enums;

namespace GymBase.Entities.Biz;

/// <summary>Một học viên trong một lộ trình. Check-in và tiến độ tính theo dòng này.</summary>
public sealed class lo_trinh_thanh_vien : BaseAuditableEntity
{
    public Guid lo_trinh_id { get; set; }

    public Guid hoc_vien_id { get; set; }

    public TrangThaiThanhVien trang_thai { get; set; }

    /// <summary>Nhóm dữ liệu học viên đồng ý cho xem. Danh sách giá trị chưa chốt.</summary>
    public List<string> pham_vi_chia_se { get; set; } = [];

    public ChiSoMucTieu? chi_so_muc_tieu { get; set; }

    /// <summary>Đơn vị suy từ <see cref="chi_so_muc_tieu"/> (kg hoặc %).</summary>
    public decimal? gia_tri_bat_dau { get; set; }

    public decimal? gia_tri_muc_tieu { get; set; }

    public string? loi_nhan { get; set; }

    /// <summary>Lý do từ chối hoặc chấm dứt.</summary>
    public string? ly_do_ket_thuc { get; set; }

    public DateTime ngay_moi { get; set; }

    public DateTime? ngay_phan_hoi { get; set; }

    public DateTime? ngay_bat_dau { get; set; }

    public DateTime? ngay_ket_thuc { get; set; }
}
