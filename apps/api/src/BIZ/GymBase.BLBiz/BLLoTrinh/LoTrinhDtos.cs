using GymBase.Entities.Biz.Enums;

namespace GymBase.BLBiz.BLLoTrinh;

public sealed record TaoLoTrinhDto(
    string ten_lo_trinh,
    LoaiLoTrinh loai_lo_trinh,
    string? mo_ta,
    DateOnly ngay_bat_dau,
    DateOnly? ngay_ket_thuc,
    IReadOnlyList<Guid>? hoc_vien_ids = null,
    IReadOnlyList<string>? pham_vi_chia_se = null,
    string? loi_nhan = null);

public sealed record MoiHocVienLoTrinhDto(
    Guid hoc_vien_id,
    IReadOnlyList<string>? pham_vi_chia_se = null,
    string? loi_nhan = null,
    ChiSoMucTieu? chi_so_muc_tieu = null,
    decimal? gia_tri_bat_dau = null,
    decimal? gia_tri_muc_tieu = null);

public sealed record PhanHoiLoiMoiLoTrinhDto(
    IReadOnlyList<string>? pham_vi_chia_se = null,
    string? ly_do = null);

public sealed record DongLoTrinhDto(
    TrangThaiLoTrinh trang_thai,
    string? ly_do = null);

public sealed record HocVienDuDieuKienDto(
    Guid tai_khoan_id,
    string ten_hien_thi,
    string? ten_nguoi_dung,
    LoaiNguoiDung loai_nguoi_dung,
    Guid? anh_dai_dien_tep_tin_id);

public sealed record ThanhVienLoTrinhDto(
    Guid id,
    Guid hoc_vien_id,
    string ten_hien_thi,
    string? ten_nguoi_dung,
    Guid? anh_dai_dien_tep_tin_id,
    TrangThaiThanhVien trang_thai,
    IReadOnlyList<string> pham_vi_chia_se,
    DateTime ngay_moi,
    DateTime? ngay_phan_hoi,
    DateTime? ngay_bat_dau,
    DateTime? ngay_ket_thuc);

public sealed record LoTrinhDto(
    Guid id,
    Guid? pt_id,
    string? pt_ten,
    Guid nguoi_tao_id,
    LoaiLoTrinh loai_lo_trinh,
    string ten_lo_trinh,
    string? mo_ta,
    DateOnly ngay_bat_dau,
    DateOnly? ngay_ket_thuc,
    TrangThaiLoTrinh trang_thai,
    string? ly_do_dong,
    IReadOnlyList<ThanhVienLoTrinhDto> thanh_vien);

public sealed record LoiMoiLoTrinhDto(
    Guid thanh_vien_id,
    Guid lo_trinh_id,
    string ten_lo_trinh,
    LoaiLoTrinh loai_lo_trinh,
    string? mo_ta,
    DateOnly ngay_bat_dau,
    DateOnly? ngay_ket_thuc,
    Guid pt_id,
    string pt_ten,
    string? loi_nhan,
    IReadOnlyList<string> pham_vi_chia_se,
    TrangThaiThanhVien trang_thai,
    DateTime ngay_moi);
