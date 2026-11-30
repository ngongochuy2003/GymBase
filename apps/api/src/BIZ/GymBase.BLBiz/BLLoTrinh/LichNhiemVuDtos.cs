using GymBase.Entities.Biz;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>
/// Lịch của một lộ trình: ngày chạy và mọi dòng <c>lich_nhiem_vu</c>, gồm cả dòng đã đóng.
/// <paramref name="ngay_dong"/> là lúc đóng thực tế (UTC), null khi đang chạy.
/// </summary>
public sealed record LichLoTrinh(
    DateOnly ngay_bat_dau,
    DateOnly ngay_ket_thuc,
    DateTime? ngay_dong,
    IReadOnlyCollection<lich_nhiem_vu> cac_dong);

/// <summary>
/// Phần riêng của một thành viên trong lộ trình. Bên gọi chỉ truyền check-in và ghi nhận của đúng thành viên đó.
/// <paramref name="ngay_tham_gia"/> là lúc chấp nhận, <paramref name="ngay_ket_thuc"/> là lúc thôi tham gia (UTC, null
/// khi còn tham gia).
/// </summary>
public sealed record HoatDongThanhVien(
    DateTime ngay_tham_gia,
    DateTime? ngay_ket_thuc,
    IReadOnlyCollection<nhat_ky_hoat_dong> check_in,
    IReadOnlyCollection<chi_so_co_the> ghi_nhan);

/// <summary>Trạng thái một nhiệm vụ của một ngày tại thời điểm đang xét.</summary>
/// <remarks>Tên thành viên snake_case như enum của entity, để trả ra API nguyên giá trị.</remarks>
public enum TrangThaiNhiemVuTrongNgay
{
    chua_toi_khung,
    trong_khung,
    da_gui,
    da_duyet,
    can_bo_sung,
    bo_lo,
    da_ghi,
}

/// <summary>
/// Một nhiệm vụ của thành viên trong một ngày. Khung mở từ <paramref name="mo_tu"/> đến hết phút
/// <paramref name="dong_luc"/>, giờ Việt Nam; khung chỉ chặn lần gửi đầu.
/// </summary>
public sealed record NhiemVuTrongNgay(
    lich_nhiem_vu dong_lich,
    TimeOnly mo_tu,
    TimeOnly dong_luc,
    TrangThaiNhiemVuTrongNgay trang_thai,
    nhat_ky_hoat_dong? check_in,
    chi_so_co_the? ghi_nhan);
