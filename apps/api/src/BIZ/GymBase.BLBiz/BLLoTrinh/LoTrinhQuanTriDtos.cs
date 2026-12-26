using GymBase.BLBiz.BLNguoiDung;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>Lộ trình trong màn theo dõi của Admin. Cố ý không có mục tiêu, mô tả hay chỉ số của học viên.</summary>
/// <param name="pt">null khi học viên tự tạo.</param>
public sealed record LoTrinhQuanTriDto(
    Guid id,
    string ten_lo_trinh,
    string loai_lo_trinh,
    string trang_thai,
    NguoiDungNganDto? pt,
    NguoiDungNganDto? nguoi_tao,
    int so_tham_gia,
    int so_cho_chap_nhan,
    DateOnly ngay_bat_dau,
    DateOnly? ngay_ket_thuc,
    DateTime ngay_tao);
