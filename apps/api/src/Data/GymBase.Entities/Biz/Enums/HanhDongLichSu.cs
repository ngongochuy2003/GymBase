namespace GymBase.Entities.Biz.Enums;

/// <summary>Hành động được ghi vào lịch sử chỉnh sửa. Danh sách đề xuất, tài liệu thiết kế để mở.</summary>
/// <remarks>Tên thành viên trùng giá trị lưu trong DB (snake_case), lưu dạng chuỗi bằng <c>HasConversion&lt;string&gt;()</c>.</remarks>
public enum HanhDongLichSu
{
    tao,
    cap_nhat,
    danh_gia,
    xac_nhan,
    xu_ly_khieu_nai,
    xu_ly_bao_cao,
    kiem_duyet,
    xem_tep_rieng_tu,
    huy,
    ket_thuc,
    duyet,
    tu_choi,
    thu_hoi_xac_minh,
    khoa,
    mo_khoa,
    dat_lai_mat_khau,
    thu_hoi_phien,
    an,
    hien,
    gan_goi,
    gui_thong_bao,
    bat_hai_lop,
    tat_hai_lop,
    xoa,
}
