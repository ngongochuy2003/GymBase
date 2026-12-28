namespace GymBase.Entities.Biz.Enums;

/// <summary>Biện pháp đã áp khi xử lý một báo cáo vi phạm.</summary>
/// <remarks>Tên thành viên trùng giá trị lưu trong DB (snake_case), lưu dạng chuỗi bằng <c>HasConversion&lt;string&gt;()</c>.</remarks>
public enum BienPhapXuLy
{
    an_noi_dung,
    khoa_tai_khoan,
    an_va_khoa,
    khac,
}
