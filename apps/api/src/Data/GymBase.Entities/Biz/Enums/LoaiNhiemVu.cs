namespace GymBase.Entities.Biz.Enums;

/// <summary>Loại nhiệm vụ trong lịch của lộ trình.</summary>
/// <remarks>Tên thành viên trùng giá trị lưu trong DB (snake_case), lưu dạng chuỗi bằng <c>HasConversion&lt;string&gt;()</c>.</remarks>
public enum LoaiNhiemVu
{
    bua_an,
    buoi_tap,
    can_nang,
    anh_co_the,
}
