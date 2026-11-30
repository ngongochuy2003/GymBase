namespace GymBase.Entities.Biz.Enums;

/// <summary>Kết quả học viên báo khi check-in.</summary>
/// <remarks>Tên thành viên trùng giá trị lưu trong DB (snake_case), lưu dạng chuỗi bằng <c>HasConversion&lt;string&gt;()</c>.</remarks>
public enum KetQuaCheckIn
{
    da_an,
    bo_bua,
    da_tap,
    tap_mot_phan,
    nghi_tap,
}
