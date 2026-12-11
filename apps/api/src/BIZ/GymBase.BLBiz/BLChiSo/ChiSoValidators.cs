using GymBase.Base.Validation;
using GymBase.Entities.Biz.Enums;
using FluentValidation;

namespace GymBase.BLBiz.BLChiSo;

/// <summary>Giới hạn chung của số đo; phần bắt buộc theo loại nhiệm vụ kiểm ở service.</summary>
public sealed class ChiSoGhiValidator : AppValidator<ChiSoGhiDto>
{
    private const int CanNangNhoNhat = 20;
    private const int CanNangLonNhat = 300;
    private const int GhiChuToiDa = 300;

    public ChiSoGhiValidator()
    {
        RuleFor(x => x.can_nang_kg)
            .InclusiveBetween(CanNangNhoNhat, CanNangLonNhat)
            .WithMessage($"Cân nặng phải trong khoảng {CanNangNhoNhat}–{CanNangLonNhat} kg.");
        RuleFor(x => x.ghi_chu).MaximumLength(GhiChuToiDa).WithMessage($"Ghi chú tối đa {GhiChuToiDa} ký tự.");
        RuleFor(x => x.che_do_xem_anh)
            .Must(c => c is null or nameof(CheDoXemAnh.rieng_tu) or nameof(CheDoXemAnh.cho_pt))
            .WithMessage("Chế độ xem ảnh không hợp lệ.");
    }
}

public sealed class ChiSoCheDoXemValidator : AppValidator<ChiSoCheDoXemDto>
{
    public ChiSoCheDoXemValidator()
    {
        RuleFor(x => x.che_do_xem_anh)
            .Must(c => c is nameof(CheDoXemAnh.rieng_tu) or nameof(CheDoXemAnh.cho_pt))
            .WithMessage("Chế độ xem ảnh không hợp lệ.");
    }
}
