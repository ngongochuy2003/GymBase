using FluentValidation;

namespace GymBase.BLAuth.BLKhangCao;

public sealed record MaKhangCaoDto(string? ma_khang_cao);

public sealed record KhangCaoGuiDto(string? ma_khang_cao, string? noi_dung);

public sealed record KhangCaoTuChoiDto(string? phan_hoi);

public sealed record KhangCaoCuaToiDto(
    string noi_dung, string trang_thai, string? phan_hoi, DateTime ngay_tao, DateTime? ngay_xu_ly);

/// <summary>Những gì người bị khóa được xem.</summary>
public sealed record TinhTrangKhoaDto(
    bool bi_khoa, string? ly_do_khoa, DateTime? ngay_khoa, KhangCaoCuaToiDto? khang_cao);

public sealed record KhangCaoDto(
    Guid Id, Guid tai_khoan_id, string ho_ten, string? email, string? ly_do_khoa, string noi_dung, string trang_thai,
    string? phan_hoi, DateTime ngay_tao, DateTime? ngay_xu_ly);

public sealed class KhangCaoGuiDtoValidator : AbstractValidator<KhangCaoGuiDto>
{
    public KhangCaoGuiDtoValidator() =>
        RuleFor(x => x.noi_dung).NotEmpty().WithMessage("Nhập nội dung yêu cầu.")
            .MaximumLength(1000).WithMessage("Tối đa 1000 ký tự.");
}

public sealed class KhangCaoTuChoiDtoValidator : AbstractValidator<KhangCaoTuChoiDto>
{
    public KhangCaoTuChoiDtoValidator() =>
        RuleFor(x => x.phan_hoi).NotEmpty().WithMessage("Nhập lý do từ chối.")
            .MaximumLength(500).WithMessage("Tối đa 500 ký tự.");
}
