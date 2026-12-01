using GymBase.BLBiz.BLLoTrinh;

namespace GymBase.BLBiz.BLCheckIn;

/// <summary>
/// Nội dung học viên tự điền. <c>bai_tap_xong_ids</c> chỉ dùng cho buổi tập; <c>anh_tep_tin_ids</c> là file đã upload với
/// mục đích <c>check_in</c>, bữa ăn tối đa 3, buổi tập 1.
/// </summary>
public record CheckInSuaDto(
    string ket_qua,
    string? ghi_chu = null,
    List<Guid>? anh_tep_tin_ids = null,
    List<Guid>? bai_tap_xong_ids = null);

/// <summary>Check-in lần đầu của hôm nay cho một mục lịch (<c>lich_nhiem_vu_id</c> là id nhiệm vụ).</summary>
public sealed record CheckInGuiDto(
    Guid lich_nhiem_vu_id,
    string ket_qua,
    string? ghi_chu = null,
    List<Guid>? anh_tep_tin_ids = null,
    List<Guid>? bai_tap_xong_ids = null)
    : CheckInSuaDto(ket_qua, ghi_chu, anh_tep_tin_ids, bai_tap_xong_ids);

public sealed record CheckInDaLuuDto(Guid id, string trang_thai);

/// <summary>Kế hoạch của mục lịch lúc gửi check-in; trường của bữa ăn và của buổi tập loại nào không dùng thì null.</summary>
public sealed record CheckInKeHoachDto(
    string tieu_de,
    string gio,
    string? mo_ta,
    int? kcal,
    string? anh_url,
    string? nhom_co,
    int? thoi_luong_phut,
    IReadOnlyList<BaiTapDto> bai_tap);

public sealed record CheckInAnhDto(Guid tep_tin_id, string url);

public sealed record CheckInDanhGiaDto(string ten_nguoi_danh_gia, string? nhan_xet, DateTime ngay_danh_gia);

/// <summary>
/// PT đánh giá bản đang chờ duyệt. <c>trang_thai</c> là <c>dat</c> (duyệt, nhận xét tùy chọn) hoặc <c>can_dieu_chinh</c>
/// (yêu cầu bổ sung, nhận xét bắt buộc); <c>phien_ban</c> là phiên bản PT đang xem.
/// </summary>
public sealed record DanhGiaCheckInDto(string trang_thai, int phien_ban, string? nhan_xet = null);

/// <summary>Một bản trong lần duyệt nhiều; <c>phien_ban</c> là phiên bản PT đang xem.</summary>
public sealed record CheckInPhienBanDto(Guid id, int phien_ban);

/// <summary>Các bản PT duyệt một lần. Chỉ để duyệt; yêu cầu bổ sung gửi từng bản kèm nhận xét.</summary>
public sealed record DuyetNhieuCheckInDto(List<CheckInPhienBanDto> cac_check_in);

/// <summary>Bản không ghi; <c>ly_do</c> là mã lỗi mà đánh giá riêng bản đó sẽ nhận.</summary>
public sealed record CheckInBoQuaDto(Guid id, string ly_do);

/// <summary>Kết quả duyệt nhiều bản, theo thứ tự đã gửi lên.</summary>
public sealed record CheckInDuyetNhieuDto(IReadOnlyList<Guid> da_duyet, IReadOnlyList<CheckInBoQuaDto> bo_qua);

/// <summary>Một dòng của hàng chờ duyệt. <c>ngay</c> theo giờ Việt Nam, <c>gui_luc</c> là UTC.</summary>
public sealed record CheckInChoDuyetDto(
    Guid id,
    Guid lo_trinh_id,
    string ten_lo_trinh,
    NguoiDto hoc_vien,
    string loai,
    string tieu_de,
    DateOnly ngay,
    DateTime gui_luc,
    string ket_qua,
    int phien_ban,
    string? ghi_chu,
    IReadOnlyList<CheckInAnhDto> anh);

/// <summary>
/// Một check-in đã gửi. <c>loai</c> là <c>bua_an</c> hoặc <c>buoi_tap</c>; <c>ngay</c> theo giờ Việt Nam, <c>gui_luc</c> là
/// UTC. <c>sua_duoc</c> và <c>duoc_danh_gia</c> tính cho người gọi; <c>danh_gia</c> null khi đang chờ duyệt hoặc tự duyệt.
/// </summary>
public sealed record CheckInChiTietDto(
    Guid id,
    Guid lo_trinh_id,
    string ten_lo_trinh,
    bool tu_tao,
    Guid lich_nhiem_vu_id,
    string loai,
    DateOnly ngay,
    string trang_thai,
    string ket_qua,
    string? ghi_chu,
    int phien_ban,
    DateTime gui_luc,
    bool sua_duoc,
    bool duoc_danh_gia,
    bool lo_trinh_da_dong,
    NguoiDto hoc_vien,
    CheckInKeHoachDto ke_hoach,
    IReadOnlyList<Guid> bai_tap_xong_ids,
    IReadOnlyList<CheckInAnhDto> anh,
    CheckInDanhGiaDto? danh_gia);

/// <summary>
/// Nội dung <c>nhat_ky_hoat_dong.chi_tiet</c>: bản chụp mục kế hoạch lúc gửi (giữ nguyên khi sửa) cùng bài đã tick và ảnh
/// đã gửi theo thứ tự.
/// </summary>
internal sealed record ChiTietCheckIn(
    string tieu_de,
    string gio,
    string? mo_ta,
    int? kcal,
    Guid? anh_ke_hoach_tep_tin_id,
    string? nhom_co,
    int? thoi_luong_phut,
    List<ChiTietBaiTap> bai_tap,
    List<Guid> bai_tap_xong_ids,
    List<Guid> anh_tep_tin_ids);
