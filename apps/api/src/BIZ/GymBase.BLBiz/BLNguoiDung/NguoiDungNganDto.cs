namespace GymBase.BLBiz.BLNguoiDung;

/// <summary>Người dùng rút gọn trong các danh sách quản trị.</summary>
public sealed record NguoiDungNganDto(Guid id, string ten, string? email, bool dang_hoat_dong);
