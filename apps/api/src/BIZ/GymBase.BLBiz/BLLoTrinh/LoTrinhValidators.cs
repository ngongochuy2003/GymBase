using FluentValidation;
using GymBase.Base.Validation;

namespace GymBase.BLBiz.BLLoTrinh;

public sealed class TaoLoTrinhValidator : AppValidator<TaoLoTrinhDto>
{
    public TaoLoTrinhValidator()
    {
        RuleFor(x => x.ten_lo_trinh)
            .NotEmpty().WithMessage("Tên lộ trình không được để trống.")
            .MaximumLength(150).WithMessage("Tên lộ trình tối đa 150 ký tự.");

        RuleFor(x => x.loai_lo_trinh)
            .IsInEnum().WithMessage("Loại lộ trình không hợp lệ.");

        RuleFor(x => x.ngay_ket_thuc)
            .Must((dto, ngayKetThuc) => !ngayKetThuc.HasValue || ngayKetThuc.Value >= dto.ngay_bat_dau)
            .WithMessage("Ngày kết thúc không được nhỏ hơn ngày bắt đầu.");
    }
}
