using GymBase.Entities.Biz.Enums;

namespace GymBase.BLBiz.BLNhanTin;

public sealed record GuiTinNhanDto(
    Guid? cuoc_tro_chuyen_id,
    Guid? nguoi_nhan_id,
    Guid ma_tin_nhan_client,
    string? noi_dung,
    Guid? tep_tin_id = null);

public sealed record TinNhanDto(
    Guid id,
    Guid cuoc_tro_chuyen_id,
    Guid nguoi_gui_id,
    LoaiTinNhan loai_tin_nhan,
    string? noi_dung,
    DateTime ngay_gui,
    bool la_cua_toi,
    long thu_tu,
    long thu_tu_thay_doi,
    bool da_xoa = false);

/// <summary>Kết quả tải bù: các tin đổi sau mốc, tăng dần theo <c>thu_tu_thay_doi</c>; <c>con_nua</c> là còn trang sau.</summary>
public sealed record ThayDoiTinNhanDto(IReadOnlyList<TinNhanDto> tin_nhan, bool con_nua);

public sealed record CuocTroChuyenDto(
    Guid id,
    TrangThaiHoiThoai trang_thai_hoi_thoai,
    bool la_nguoi_khoi_tao,
    Guid doi_phuong_id,
    string doi_phuong_ten,
    string? doi_phuong_username,
    LoaiNguoiDung doi_phuong_vai_tro,
    Guid? doi_phuong_anh_id,
    string? tin_nhan_cuoi,
    DateTime ngay_cap_nhat,
    int so_chua_doc,
    bool bi_chan,
    bool la_ban_be,
    long thu_tu_cuoi);
