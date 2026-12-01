using FluentValidation;
using GymBase.Base.Validation;
using GymBase.Entities.Biz.Enums;

namespace GymBase.BLBiz.BLCheckIn;

/// <summary>Đánh giá của PT: duyệt thì nhận xét tùy chọn, yêu cầu bổ sung thì bắt buộc.</summary>
public sealed class DanhGiaCheckInValidator : AppValidator<DanhGiaCheckInDto>
{
    public DanhGiaCheckInValidator()
    {
        RuleFor(x => x.trang_thai)
            .Must(t => t is nameof(TrangThaiNhatKy.dat) or nameof(TrangThaiNhatKy.can_dieu_chinh))
            .WithMessage("Chọn duyệt hoặc yêu cầu bổ sung.");
        RuleFor(x => x.nhan_xet)
            .NotEmpty()
            .When(x => x.trang_thai == nameof(TrangThaiNhatKy.can_dieu_chinh))
            .WithMessage("Nhập nội dung cần học viên bổ sung.");
        RuleFor(x => x.nhan_xet)
            .MaximumLength(CheckInNoiDungValidator.GhiChuToiDa)
            .WithMessage($"Nhận xét tối đa {CheckInNoiDungValidator.GhiChuToiDa} ký tự.");
    }
}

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
