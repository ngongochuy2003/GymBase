using FluentValidation;
using GymBase.Base.Validation;

namespace GymBase.BLBiz.BLNhanTin;

public sealed class GuiTinNhanValidator : AppValidator<GuiTinNhanDto>
{
    public GuiTinNhanValidator()
    {
        RuleFor(x => x.ma_tin_nhan_client)
            .NotEmpty().WithMessage("Mã tin nhắn không được để trống.");

        RuleFor(x => x)
            .Must(x => x.cuoc_tro_chuyen_id.HasValue || x.nguoi_nhan_id.HasValue)
            .WithMessage("Phải chỉ định cuộc trò chuyện hoặc người nhận.");

        RuleFor(x => x)
            .Must(x => !string.IsNullOrWhiteSpace(x.noi_dung) || x.tep_tin_id.HasValue)
            .WithMessage("Nội dung tin nhắn không được để trống.");

        RuleFor(x => x.noi_dung)
            .MaximumLength(4000).WithMessage("Nội dung tin nhắn tối đa 4000 ký tự.")
            .When(x => x.noi_dung is not null);
    }
}

public sealed class ThaCamXucValidator : AppValidator<ThaCamXucDto>
{
    /// <summary>Bộ cảm xúc được thả, theo thứ tự hiển thị.</summary>
    public static readonly string[] CamXucChoPhep = ["❤️", "👍", "😆", "😮", "😢", "😡"];

    public ThaCamXucValidator()
    {
        RuleFor(x => x.cam_xuc)
            .Must(camXuc => CamXucChoPhep.Contains(camXuc)).WithMessage("Cảm xúc không hợp lệ.")
            .When(x => x.cam_xuc is not null);
    }
}
