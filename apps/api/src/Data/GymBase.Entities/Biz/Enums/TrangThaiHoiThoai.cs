namespace GymBase.Entities.Biz.Enums;

/// <summary>Hội thoại đã được người nhận chấp nhận hay còn là tin nhắn chờ.</summary>
/// <remarks>Tên thành viên trùng giá trị lưu trong DB (snake_case), lưu dạng chuỗi bằng <c>HasConversion&lt;string&gt;()</c>.</remarks>
public enum TrangThaiHoiThoai
{
    dang_cho,
    da_chap_nhan,
    tu_choi,
}
