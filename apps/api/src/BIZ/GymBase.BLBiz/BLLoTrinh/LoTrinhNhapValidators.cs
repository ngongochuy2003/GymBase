using System.Text.Json;
using FluentValidation;
using GymBase.Base.Validation;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>Nháp được phép dở dang nên chỉ kiểm hình dạng và độ lớn.</summary>
public sealed class LoTrinhNhapLuuValidator : AppValidator<LoTrinhNhapLuuDto>
{
    // Form đầy nhất (24 tuần, mỗi tuần 7 buổi) vẫn nhỏ hơn mức này.
    private const int DoDaiToiDa = 1_000_000;
    private const int AnhToiDa = 200;

    public LoTrinhNhapLuuValidator()
    {
        RuleFor(x => x.du_lieu)
            .Must(d => d.ValueKind == JsonValueKind.Object).WithMessage("Dữ liệu nháp phải là một đối tượng JSON.")
            .Must(d => d.ValueKind != JsonValueKind.Object || d.GetRawText().Length <= DoDaiToiDa)
            .WithMessage("Nháp quá lớn.");
        RuleFor(x => x.anh_tep_tin_ids).NotNull()
            .Must(ids => ids is null || ids.Count <= AnhToiDa).WithMessage($"Tối đa {AnhToiDa} ảnh.");
    }
}
