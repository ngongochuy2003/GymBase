namespace GymBase.Entities.Biz.Enums;

/// <summary>Loại tệp đính kèm tin nhắn, để app biết cách hiện.</summary>
/// <remarks>Tên thành viên trùng giá trị lưu trong DB (snake_case), lưu dạng chuỗi bằng <c>HasConversion&lt;string&gt;()</c>.</remarks>
public enum LoaiTepTinNhan
{
    anh,
    video,
    ghi_am,
}
