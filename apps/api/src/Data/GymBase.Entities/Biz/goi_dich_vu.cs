using GymBase.Base.Entities;

namespace GymBase.Entities.Biz;

/// <summary>
/// Một gói dịch vụ và hạn mức của nó. Ở các cột hạn mức, null là không giới hạn, 0 là không được dùng.
/// </summary>
public sealed class goi_dich_vu : BaseAuditableEntity
{
    /// <summary>Mã code dùng để tìm gói, ví dụ <c>free</c>.</summary>
    public string ma { get; set; } = string.Empty;

    public string ten { get; set; } = string.Empty;

    /// <summary>Số lộ trình PT được giữ cùng lúc.</summary>
    public int? so_lo_trinh_pt_toi_da { get; set; }

    /// <summary>Số lộ trình học viên được tự tạo, tính cả đời tài khoản.</summary>
    public int? so_lo_trinh_tu_tao_toi_da { get; set; }

    /// <summary>Độ dài tối đa của một lộ trình tự tạo.</summary>
    public int? so_tuan_tu_tao_toi_da { get; set; }
}
