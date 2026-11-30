namespace GymBase.Entities.Biz.Enums;

/// <summary>Hình thức PT nhận dạy.</summary>
/// <remarks>Tên thành viên trùng giá trị lưu trong DB (snake_case), lưu dạng chuỗi bằng <c>HasConversion&lt;string&gt;()</c>.</remarks>
public enum HinhThucHuanLuyen
{
    online,
    offline,
    ca_hai,
}
