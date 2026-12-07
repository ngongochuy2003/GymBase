namespace GymBase.BLBiz.BLPt;

public sealed record PtTomTatDto(
    Guid tai_khoan_id,
    string ten_hien_thi,
    string? ten_nguoi_dung,
    Guid? anh_dai_dien_tep_tin_id,
    string? gioi_thieu,
    string? khu_vuc_hoat_dong,
    IReadOnlyList<string>? chuyen_mon,
    short? so_nam_kinh_nghiem,
    string? hinh_thuc_huan_luyen,
    string trang_thai_xac_minh,
    string? ten_khu_vuc = null,
    int so_nguoi_theo_doi = 0);
