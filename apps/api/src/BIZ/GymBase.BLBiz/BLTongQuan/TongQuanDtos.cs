using GymBase.BLBiz.BLNguoiDung;

namespace GymBase.BLBiz.BLTongQuan;

/// <summary>Số người dùng. Vai trò tính theo hồ sơ; <c>chua_co_ho_so</c> là người đã đăng ký nhưng chưa chọn vai trò.</summary>
/// <param name="dung_gan_day">Có đăng nhập hoặc làm mới phiên trong 7 ngày qua.</param>
/// <param name="moi_ky_truoc">Số người mới của khoảng thời gian liền trước, cùng độ dài, để so sánh.</param>
public sealed record TongQuanNguoiDungDto(
    int tong, int hoc_vien, int pt, int ca_hai, int chua_co_ho_so, int quan_tri, int bi_khoa, int dung_gan_day, int moi, int moi_ky_truoc);

/// <summary>Số PT (gồm người vừa là PT vừa là học viên) theo trạng thái xác minh.</summary>
public sealed record TongQuanPtDto(int tong, int da_xac_minh, int cho_duyet, int tu_choi);

/// <summary>Một gói và số người đang dùng; gói mặc định tính mọi người dùng chưa được gán gói khác.</summary>
public sealed record TongQuanGoiDto(Guid id, string ma, string ten, bool mac_dinh, int so_nguoi_dung, int sap_het_han);

public sealed record TongQuanLoTrinhDto(int dang_hoat_dong, int tam_dung, int hoan_thanh, int that_bai, int moi, int hoc_vien_dang_tap);

public sealed record TongQuanNoiDungDto(
    int tong_bai_viet, int bai_viet_dang_an, int bai_viet_moi, int binh_luan_moi, int luot_thich_moi, int tin_nhan_moi, int cuoc_goi_moi, int ket_ban_moi);

/// <summary>Số việc chờ Admin; menu dùng để hiện con số cạnh từng mục.</summary>
public sealed record ViecChoDto(int pt_cho_duyet, int kiem_duyet, int bao_cao, int bao_cao_nghiem_trong, int khieu_nai, int tong);

/// <summary>Một điểm trên biểu đồ theo ngày (giờ Việt Nam).</summary>
public sealed record DiemTheoNgayDto(DateOnly ngay, int tai_khoan_moi, int bai_viet_moi, int check_in);

public sealed record NhanSoLuongDto(string ma, string ten, int so_luong);

/// <summary>Một việc nên làm trước.</summary>
/// <param name="loai"><c>pt</c>, <c>bao_cao</c> hoặc <c>khieu_nai</c>; <paramref name="id"/> là Id để mở đúng màn hình.</param>
public sealed record ViecUuTienDto(string loai, Guid id, NguoiDungNganDto? nguoi, string? chi_tiet, bool nghiem_trong, DateTime tu_luc);

public sealed record TongQuanDto(
    int so_ngay,
    TongQuanNguoiDungDto nguoi_dung,
    TongQuanPtDto pt,
    IReadOnlyList<TongQuanGoiDto> goi_dich_vu,
    TongQuanLoTrinhDto lo_trinh,
    TongQuanNoiDungDto noi_dung,
    ViecChoDto viec_cho,
    IReadOnlyList<ViecUuTienDto> viec_uu_tien,
    IReadOnlyList<DiemTheoNgayDto> theo_ngay,
    IReadOnlyList<NhanSoLuongDto> muc_tieu,
    IReadOnlyList<NhanSoLuongDto> thiet_bi);
