using FluentValidation;
using GymBase.Base.Validation;

namespace GymBase.BLBiz.BLCheckIn;

/// <summary>
/// Giới hạn chung của nội dung check-in. Kết quả, số ảnh và bài tập phụ thuộc loại nhiệm vụ nên
/// <see cref="CheckInService"/> kiểm sau khi đọc mục lịch.
/// </summary>
public sealed class CheckInNoiDungValidator : AppValidator<CheckInSuaDto>
{
    public const int GhiChuToiDa = 300;

    public CheckInNoiDungValidator()
    {
        RuleFor(x => x.ket_qua).NotEmpty().WithMessage("Chọn kết quả.");
        RuleFor(x => x.ghi_chu).MaximumLength(GhiChuToiDa).WithMessage($"Ghi chú tối đa {GhiChuToiDa} ký tự.");
    }
}
