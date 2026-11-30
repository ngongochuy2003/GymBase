namespace GymBase.Entities.Biz.Enums;

/// <summary>Vòng đời lộ trình. <c>tam_dung</c> giữ chỗ, chưa dùng.</summary>
/// <remarks>Tên thành viên trùng giá trị lưu trong DB (snake_case), lưu dạng chuỗi bằng <c>HasConversion&lt;string&gt;()</c>.</remarks>
public enum TrangThaiLoTrinh
{
    dang_hoat_dong,
    tam_dung,
    hoan_thanh,
    that_bai,
}
