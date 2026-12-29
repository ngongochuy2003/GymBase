namespace GymBase.Entities.Biz;

/// <summary>Bài viết một tài khoản đã lưu để xem lại. Khóa chính kép; bỏ lưu thì xóa hẳn dòng.</summary>
public sealed class bai_viet_luu
{
    public Guid tai_khoan_id { get; set; }

    public Guid bai_viet_id { get; set; }

    public DateTime ngay_luu { get; set; }
}
