using FluentValidation;
using GymBase.Base.Entities;
using GymBase.Base.Validation;

namespace GymBase.BLDI.BLDanhMuc;

/// <summary>Một mục danh mục trong trang quản trị, gồm cả mục đã ngừng dùng.</summary>
/// <param name="dang_dung">false: không hiện trong dropdown nữa, hồ sơ cũ đã chọn vẫn giữ.</param>
public sealed record DanhMucQuanTriDto(
    Guid id,
    string ma_dinh_danh,
    string ma,
    string ten,
    string? mo_ta,
    int? cap,
    Guid? danh_muc_cap_tren_id,
    bool dang_dung,
    DateTime ngay_tao) : IHasId
{
    Guid IHasId.Id => id;
}

/// <summary>Một loại danh mục và số mục của nó.</summary>
public sealed record LoaiDanhMucDto(string ma_dinh_danh, int dang_dung, int tong);

/// <summary>Body thêm mục. Loại, mã và mục cha không đổi được sau khi tạo vì hồ sơ đã lưu theo mục đó.</summary>
public sealed class DanhMucCreateDto
{
    /// <summary>Loại đã có trong hệ thống; loại mới phải thêm cùng code dùng nó.</summary>
    public string ma_dinh_danh { get; init; } = string.Empty;

    public string ma { get; init; } = string.Empty;

    public string ten { get; init; } = string.Empty;

    public string? mo_ta { get; init; }

    public Guid? danh_muc_cap_tren_id { get; init; }
}

public sealed class DanhMucUpdateDto
{
    public string ten { get; init; } = string.Empty;

    public string? mo_ta { get; init; }

    public bool dang_dung { get; init; } = true;
}

public sealed class DanhMucCreateValidator : AppValidator<DanhMucCreateDto>
{
    public DanhMucCreateValidator()
    {
        RuleFor(x => x.ma_dinh_danh).NotEmpty().MaximumLength(DanhMucGioiHan.Ma).WithName("Loại danh mục");
        RuleFor(x => x.ma).NotEmpty().MaximumLength(DanhMucGioiHan.Ma).Matches("^[a-z0-9_]+$")
            .WithMessage("Mã chỉ gồm chữ thường không dấu, số và gạch dưới.").WithName("Mã");
        RuleFor(x => x.ten).NotEmpty().MaximumLength(DanhMucGioiHan.Ten).Must(t => !t.Contains('/'))
            .WithMessage("Tên không được chứa dấu gạch chéo.").WithName("Tên");
        RuleFor(x => x.mo_ta).MaximumLength(DanhMucGioiHan.MoTa).WithName("Mô tả");
    }
}

public sealed class DanhMucUpdateValidator : AppValidator<DanhMucUpdateDto>
{
    public DanhMucUpdateValidator()
    {
        RuleFor(x => x.ten).NotEmpty().MaximumLength(DanhMucGioiHan.Ten).Must(t => !t.Contains('/'))
            .WithMessage("Tên không được chứa dấu gạch chéo.").WithName("Tên");
        RuleFor(x => x.mo_ta).MaximumLength(DanhMucGioiHan.MoTa).WithName("Mô tả");
    }
}
