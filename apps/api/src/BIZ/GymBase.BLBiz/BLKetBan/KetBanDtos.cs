namespace GymBase.BLBiz.BLKetBan;

/// <summary>Một người bạn trong danh sách chọn. <c>anh_dai_dien_url</c> là URL đã ký, null khi chưa có ảnh.</summary>
public sealed record BanBeDto(Guid tai_khoan_id, string ten_hien_thi, string? ten_nguoi_dung, string? anh_dai_dien_url);
