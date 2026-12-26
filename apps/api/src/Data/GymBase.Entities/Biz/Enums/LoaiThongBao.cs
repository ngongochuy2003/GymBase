namespace GymBase.Entities.Biz.Enums;

/// <summary>Loại thông báo. Danh sách chưa đầy đủ, thêm khi có nghiệp vụ mới.</summary>
/// <remarks>Tên thành viên trùng giá trị lưu trong DB (snake_case), lưu dạng chuỗi bằng <c>HasConversion&lt;string&gt;()</c>.</remarks>
public enum LoaiThongBao
{
    nhac_an,
    nhac_tap,
    tin_nhan,
    danh_gia,
    loi_moi_lo_trinh,
    check_in,
    nhac_can_nang,
    nhac_anh_co_the,
    cap_nhat_lo_trinh,
    loi_moi_ket_ban,
    chap_nhan_ket_ban,
    xac_minh_pt,
    he_thong,
}
