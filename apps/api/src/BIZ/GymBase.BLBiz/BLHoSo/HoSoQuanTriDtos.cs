using GymBase.BLBiz.BLGoiDichVu;

namespace GymBase.BLBiz.BLHoSo;

/// <summary>Thiết bị cài app. Không có push token.</summary>
public sealed record ThietBiQuanTriDto(Guid id, string nen_tang, bool dang_hoat_dong, DateTime ngay_hoat_dong_cuoi);

/// <summary>Phần công khai của hồ sơ; null nếu tài khoản chưa lập hồ sơ.</summary>
public sealed record HoSoTomTatDto(
    string loai_nguoi_dung,
    string ten_hien_thi,
    string? ten_nguoi_dung,
    string? anh_dai_dien_url,
    string? gioi_thieu,
    string? khu_vuc,
    string? trang_thai_xac_minh,
    DateTime ngay_tao);

/// <summary>
/// Hồ sơ và hoạt động của một tài khoản cho Admin. Cố ý không có ngày sinh, giới tính, chỉ số cơ thể, ảnh cơ thể hay tin nhắn.
/// </summary>
public sealed record HoSoQuanTriDto(
    HoSoTomTatDto? ho_so,
    IReadOnlyList<GoiCuaTaiKhoanDto> goi,
    IReadOnlyList<ThietBiQuanTriDto> thiet_bi,
    int so_bai_viet,
    int so_lo_trinh_quan_ly,
    int so_lo_trinh_tham_gia,
    int so_ban_be,
    int so_lan_bi_bao_cao);
