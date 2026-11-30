namespace GymBase.Entities.Biz.Enums;

/// <summary>Vòng đời lời mời và quan hệ bạn bè.</summary>
/// <remarks>Tên thành viên trùng giá trị lưu trong DB (snake_case), lưu dạng chuỗi bằng <c>HasConversion&lt;string&gt;()</c>.</remarks>
public enum TrangThaiKetBan
{
    cho_phan_hoi,
    da_chap_nhan,
    tu_choi,
    da_huy,
    da_huy_ket_ban,
}
