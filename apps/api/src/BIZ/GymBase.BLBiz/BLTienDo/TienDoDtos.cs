using GymBase.Base.Paging;
using GymBase.BLBiz.BLChiSo;
using GymBase.BLBiz.BLLoTrinh;

namespace GymBase.BLBiz.BLTienDo;

/// <summary>Số bữa ăn hoặc buổi tập đã check-in trên số đã đến hạn (đã check-in hoặc bỏ lỡ).</summary>
public sealed record SoDaCheckDto(int da_check, int tong);

/// <summary>Một lần cân. <c>ghi_luc</c> là UTC, <c>tuan</c> là tuần của lộ trình lúc cân.</summary>
public sealed record LanCanDto(DateTime ghi_luc, int tuan, decimal can_nang_kg);

/// <summary>Một ảnh cơ thể người gọi xem được. <c>chi_so_id</c> dùng để đổi chế độ xem.</summary>
public sealed record AnhMocDto(Guid chi_so_id, DateTime ghi_luc, int tuan, string url, string che_do_xem_anh);

public sealed record NhanXetPtDto(NguoiDto nguoi_danh_gia, string nhan_xet, DateTime ngay_danh_gia);

/// <summary>
/// Tổng quan tiến độ của một thành viên. Cân nặng và ảnh xếp cũ trước; <c>so_anh_an</c> là số ảnh cơ thể người gọi không
/// được xem; <c>tuan_thu</c> từ 0 đến 100, null khi chưa có nhiệm vụ đến hạn.
/// </summary>
public sealed record TienDoDto(
    string ten_lo_trinh,
    DateOnly ngay_ket_thuc,
    string? muc_tieu,
    CanNangMucTieuDto? can_nang_muc_tieu,
    IReadOnlyList<LanCanDto> can_nang,
    SoDaCheckDto buoi_tap,
    SoDaCheckDto bua_an,
    int? tuan_thu,
    IReadOnlyList<AnhMocDto> anh,
    int so_anh_an,
    NhanXetPtDto? nhan_xet_moi_nhat);

/// <summary>
/// Bộ lọc lịch sử, bỏ trống là không lọc. <c>loai</c>: <c>bua_an</c>, <c>buoi_tap</c>; <c>ket_qua</c>: <c>da_check</c>,
/// <c>bo_lo</c>; <c>trang_thai</c> duyệt: <c>cho_kiem_tra</c>, <c>dat</c>, <c>can_dieu_chinh</c>, hoặc <c>da_danh_gia</c> (hai giá trị
/// sau cùng gộp lại).
/// </summary>
public sealed record LichSuCheckInLocDto(string? loai, string? ket_qua, string? trang_thai);

/// <summary>
/// Một bữa ăn hoặc buổi tập đã đến hạn. <c>trang_thai</c> là <c>bo_lo</c> hoặc trạng thái duyệt của check-in
/// (<c>cho_kiem_tra</c>, <c>dat</c>, <c>can_dieu_chinh</c>); dòng bỏ lỡ không có <c>check_in_id</c>, <c>ket_qua</c>,
/// <c>gui_luc</c> (UTC) và ảnh. Dòng đã check-in lấy tên, giờ theo kế hoạch lúc gửi.
/// </summary>
public sealed record DongLichSuDto(
    Guid? check_in_id,
    Guid lich_nhiem_vu_id,
    NguoiDto hoc_vien,
    DateOnly ngay,
    int tuan,
    string loai,
    string tieu_de,
    string gio,
    string? mo_ta,
    string? nhom_co,
    int? kcal,
    string trang_thai,
    string? ket_qua,
    DateTime? gui_luc,
    string? anh_url);

/// <summary>Số dòng theo trạng thái, tính trên mọi trang, chỉ theo bộ lọc <c>loai</c>.</summary>
public sealed record SoLuongLichSuDto(int cho_kiem_tra, int dat, int can_dieu_chinh, int bo_lo);

/// <summary>Một trang lịch sử, ngày mới trước, trong ngày giờ muộn trước.</summary>
public sealed record LichSuCheckInDto(
    IReadOnlyList<DongLichSuDto> data, PagingMeta meta, SoLuongLichSuDto so_luong);
