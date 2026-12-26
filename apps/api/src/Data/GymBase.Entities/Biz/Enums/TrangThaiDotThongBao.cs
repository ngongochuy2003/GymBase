namespace GymBase.Entities.Biz.Enums;

/// <summary>Vòng đời một đợt thông báo hệ thống.</summary>
/// <remarks>Tên thành viên trùng giá trị lưu trong DB (snake_case), lưu dạng chuỗi bằng <c>HasConversion&lt;string&gt;()</c>.</remarks>
public enum TrangThaiDotThongBao
{
    cho_gui,
    dang_gui,
    hoan_tat,
}
