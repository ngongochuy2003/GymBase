using FluentValidation;

namespace GymBase.BLBiz.BLTimKiem;

/// <summary>Tham số tìm kiếm trên query string.</summary>
public class TimKiemRequest
{
    public const int DefaultPageSize = 20;
    public const int MaxPageSize = 50;

    /// <summary>Từ khóa, 2 đến 50 ký tự sau khi bỏ khoảng trắng đầu cuối.</summary>
    public string? search { get; set; }

    public string? cursor { get; set; }

    public int page_size { get; set; } = DefaultPageSize;
}

public sealed class TimNguoiRequest : TimKiemRequest
{
    /// <summary><c>pt</c>, <c>hoc_vien</c> hoặc trống là tất cả.</summary>
    public string? loai { get; set; }
}

public sealed record NguoiTimKiemDto(
    Guid tai_khoan_id,
    string ten_hien_thi,
    string? ten_nguoi_dung,
    string? anh_dai_dien_url,
    bool la_pt,
    string? quan_he);

public sealed class TimKiemRequestValidator : AbstractValidator<TimKiemRequest>
{
    public const int MinKeyword = 2;
    public const int MaxKeyword = 50;

    public TimKiemRequestValidator() =>
        RuleFor(x => x.search)
            .Must(s => s?.Trim().Length is >= MinKeyword and <= MaxKeyword)
            .WithMessage($"Từ khóa phải từ {MinKeyword} đến {MaxKeyword} ký tự.");
}

public sealed class TimNguoiRequestValidator : AbstractValidator<TimNguoiRequest>
{
    public TimNguoiRequestValidator()
    {
        Include(new TimKiemRequestValidator());
        RuleFor(x => x.loai)
            .Must(l => string.IsNullOrEmpty(l) || l is "pt" or "hoc_vien")
            .WithMessage("Loại phải là pt hoặc hoc_vien.");
    }
}
