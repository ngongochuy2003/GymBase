using FluentValidation;
using GymBase.Base.Validation;
using GymBase.BLBiz.BLNguoiDung;

namespace GymBase.BLBiz.BaiViet;

/// <summary>Ảnh hoặc video của bài viết. <c>url</c> chỉ có với nội dung ngoài; tệp tải lên xem qua <c>GET /kiem-duyet/{tep_tin_id}</c>.</summary>
public sealed record TepBaiVietQuanTriDto(Guid tep_tin_id, string loai_mime, string? url, string trang_thai_kiem_duyet);

/// <summary>Bài viết trong danh sách quản trị, gồm cả bài đã ẩn.</summary>
public sealed record BaiVietQuanTriDto(
    Guid id,
    NguoiDungNganDto? tac_gia,
    string? noi_dung,
    string loai_bai_viet,
    string che_do_hien_thi,
    string trang_thai,
    int so_luot_thich,
    int so_binh_luan,
    int so_bao_cao_mo,
    DateTime ngay_tao,
    IReadOnlyList<TepBaiVietQuanTriDto> tep);

/// <summary>Bình luận trong màn quản trị.</summary>
public sealed record BinhLuanQuanTriDto(
    Guid id, Guid bai_viet_id, NguoiDungNganDto? nguoi_viet, string? noi_dung, bool dang_hien, DateTime ngay_tao);

/// <summary>Body ẩn bài viết hoặc bình luận.</summary>
public sealed class AnNoiDungDto
{
    /// <summary>Lý do, bắt buộc; gửi cho người đăng.</summary>
    public string ly_do { get; init; } = string.Empty;
}

public sealed class AnNoiDungValidator : AppValidator<AnNoiDungDto>
{
    public AnNoiDungValidator() => RuleFor(x => x.ly_do).NotEmpty().MaximumLength(500).WithName("Lý do");
}
