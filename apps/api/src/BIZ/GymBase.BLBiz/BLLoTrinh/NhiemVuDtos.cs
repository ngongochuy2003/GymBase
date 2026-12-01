namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>Nhiệm vụ của từng ngày được hỏi, xếp theo ngày; ngày không có nhiệm vụ thì danh sách rỗng.</summary>
public sealed record NhiemVuDanhSachDto(IReadOnlyList<NhiemVuNgayDto> cac_ngay);

public sealed record NhiemVuNgayDto(DateOnly ngay, IReadOnlyList<NhiemVuDto> nhiem_vu);

/// <summary>
/// Một nhiệm vụ của một ngày. <c>id</c> là dòng lịch; <c>gio</c>, <c>mo_tu</c>, <c>dong_luc</c> dạng <c>HH:mm</c> giờ Việt Nam.
/// <c>trang_thai</c> (<see cref="TrangThaiNhiemVuTrongNgay"/>) là của người gọi nếu họ đang tham gia, không thì chỉ theo khung
/// giờ. <c>thanh_vien_ids</c> (người có nhiệm vụ này) và <c>da_lam_ids</c> (người đã check-in hoặc đã ghi) là id tài khoản,
/// chỉ người quản lý nhận, người khác là null. <c>check_in_id</c> là check-in của người gọi cho nhiệm vụ này, null khi chưa gửi.
/// </summary>
public sealed record NhiemVuDto(
    Guid id,
    string loai,
    string tieu_de,
    string gio,
    string mo_tu,
    string dong_luc,
    string trang_thai,
    string? ket_qua,
    Guid? check_in_id,
    string? mo_ta,
    int? kcal,
    string? nhom_co,
    int? thoi_luong_phut,
    int? so_bai_tap,
    IReadOnlyList<Guid>? thanh_vien_ids,
    IReadOnlyList<Guid>? da_lam_ids);
