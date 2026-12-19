namespace GymBase.Entities.Biz.Enums;

/// <summary>Trạng thái tiền kiểm và hậu kiểm của một tệp ảnh/video.</summary>
/// <remarks>Tên thành viên trùng giá trị lưu trong DB (snake_case), lưu dạng chuỗi bằng <c>HasConversion&lt;string&gt;()</c>.</remarks>
public enum TrangThaiKiemDuyet
{
    khong_can,
    cho_kiem_duyet,
    dang_kiem_duyet,
    da_duyet,
    can_xem_xet,
    tu_choi,
    bi_go,
}
