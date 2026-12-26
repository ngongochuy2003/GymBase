using GymBase.Base.Validation;
using FluentValidation;
using GymBase.BLBiz.BLNguoiDung;

namespace GymBase.BLBiz.BLXacMinhPt;

/// <summary>Một PT trong danh sách xác minh.</summary>
/// <param name="ngay_gui">Lần lưu hồ sơ gần nhất, dùng để xếp ai chờ lâu hơn.</param>
public sealed record PtXacMinhDto(
    Guid tai_khoan_id,
    string ten_hien_thi,
    string? ten_nguoi_dung,
    string? anh_dai_dien_url,
    string? khu_vuc,
    short? so_nam_kinh_nghiem,
    int so_chung_chi,
    string trang_thai_xac_minh,
    DateTime ngay_gui);

/// <summary>Chứng chỉ PT nộp. Nội dung tệp lấy qua <c>GET /kiem-duyet/{tep_tin_id}</c> (URL ngắn hạn).</summary>
public sealed record ChungChiXacMinhDto(Guid tep_tin_id, string ten, string? don_vi_cap, short? nam_cap);

/// <summary>Hồ sơ đầy đủ để Admin quyết định.</summary>
public sealed record PtXacMinhChiTietDto(
    Guid tai_khoan_id,
    string ten_hien_thi,
    string? ten_nguoi_dung,
    string? ho_ten,
    string? email,
    bool dang_hoat_dong,
    string? anh_dai_dien_url,
    string? gioi_thieu,
    string? khu_vuc,
    IReadOnlyList<string> chuyen_mon,
    short? so_nam_kinh_nghiem,
    string? hinh_thuc_huan_luyen,
    string trang_thai_xac_minh,
    string? ly_do_tu_choi,
    NguoiDungNganDto? nguoi_xac_minh,
    DateTime? ngay_xac_minh,
    DateTime ngay_gui,
    IReadOnlyList<ChungChiXacMinhDto> chung_chi);

/// <summary>Body từ chối hoặc thu hồi xác minh.</summary>
public sealed class LyDoXacMinhDto
{
    /// <summary>Lý do, bắt buộc; PT đọc được trong app.</summary>
    public string ly_do { get; init; } = string.Empty;
}

public sealed class LyDoXacMinhValidator : AppValidator<LyDoXacMinhDto>
{
    public LyDoXacMinhValidator() => RuleFor(x => x.ly_do).NotEmpty().MaximumLength(500).WithName("Lý do");
}
