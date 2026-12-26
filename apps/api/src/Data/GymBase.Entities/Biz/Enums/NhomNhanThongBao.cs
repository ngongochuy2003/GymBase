namespace GymBase.Entities.Biz.Enums;

/// <summary>Nhóm người nhận của một đợt thông báo hệ thống.</summary>
/// <remarks>Tên thành viên trùng giá trị lưu trong DB (snake_case), lưu dạng chuỗi bằng <c>HasConversion&lt;string&gt;()</c>.</remarks>
public enum NhomNhanThongBao
{
    tat_ca,
    pt,
    hoc_vien,
}
