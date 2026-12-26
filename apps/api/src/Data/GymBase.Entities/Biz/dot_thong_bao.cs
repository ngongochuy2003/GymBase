using GymBase.Base.Entities;
using GymBase.Entities.Biz.Enums;

namespace GymBase.Entities.Biz;

/// <summary>
/// Một đợt thông báo Admin gửi cho nhiều người. Worker tạo dòng <c>thong_bao</c> theo từng lô, <see cref="con_tro"/> nhớ đã tới
/// đâu nên tắt host giữa chừng thì chạy tiếp được.
/// </summary>
public sealed class dot_thong_bao : BaseEntity
{
    public string tieu_de { get; set; } = string.Empty;

    public string noi_dung { get; set; } = string.Empty;

    public NhomNhanThongBao nhom_nhan { get; set; }

    public TrangThaiDotThongBao trang_thai { get; set; }

    /// <summary>Id tài khoản cuối cùng đã xét; null khi chưa bắt đầu.</summary>
    public Guid? con_tro { get; set; }

    /// <summary>Số người đã được tạo thông báo.</summary>
    public int so_nguoi_nhan { get; set; }

    public Guid nguoi_tao_id { get; set; }

    public DateTime ngay_tao { get; set; }

    public DateTime? ngay_hoan_tat { get; set; }
}
