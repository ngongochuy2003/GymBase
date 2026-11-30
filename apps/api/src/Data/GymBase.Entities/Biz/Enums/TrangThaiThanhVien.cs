namespace GymBase.Entities.Biz.Enums;

/// <summary>Trạng thái của một học viên trong lộ trình.</summary>
/// <remarks>Tên thành viên trùng giá trị lưu trong DB (snake_case), lưu dạng chuỗi bằng <c>HasConversion&lt;string&gt;()</c>.</remarks>
public enum TrangThaiThanhVien
{
    cho_chap_nhan,
    tham_gia,
    tu_choi,
    da_huy,
    da_ket_thuc,
    cham_dut,
}
