namespace GymBase.Entities.Biz.Enums;

/// <summary>Loại bản ghi có lịch sử chỉnh sửa. Danh sách đề xuất, tài liệu thiết kế để mở.</summary>
/// <remarks>Tên thành viên trùng giá trị lưu trong DB (snake_case), lưu dạng chuỗi bằng <c>HasConversion&lt;string&gt;()</c>.</remarks>
public enum LoaiDoiTuongLichSu
{
    nhat_ky_hoat_dong,
    lo_trinh,
    lich_nhiem_vu,
    bao_cao_vi_pham,
    tep_tin,
    khieu_nai_kiem_duyet,
    tai_khoan,
    ho_so_pt,
    bai_viet,
    tuong_tac_bai_viet,
    danh_muc,
    goi_dich_vu,
    tai_khoan_goi,
    dot_thong_bao,
}
