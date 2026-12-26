using System.Globalization;
using FluentValidation;
using GymBase.Base.Validation;

namespace GymBase.BLBiz.BLLichTap;

/// <summary>Dời buổi tập: ngày dạng <c>yyyy-MM-dd</c>, giờ dạng <c>HH:mm</c> (bội số 15 phút, từ 05:00, trừ hoàn tác), thời lượng tùy chọn.</summary>
public sealed class DoiBuoiValidator : AppValidator<DoiBuoiDto>
{
    internal const int GioBoiSoPhut = 15;
    internal static readonly TimeOnly GioSomNhat = new(5, 0);

    public DoiBuoiValidator()
    {
        RuleFor(x => x.ngay)
            .Must(n => DateOnly.TryParseExact(n, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _))
            .WithMessage("Ngày dạng yyyy-MM-dd.");
        RuleFor(x => x.gio)
            .Must(g => TimeOnly.TryParseExact(g, "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out _))
            .WithMessage("Giờ dạng HH:mm.")
            .Must((dto, g) => dto.hoan_tac || !GioHopLeDa(g) || TroiLuoi(g!))
            .WithMessage($"Giờ bắt đầu là bội số của {GioBoiSoPhut} phút, từ {GioSomNhat:HH\\:mm}.");
        RuleFor(x => x.thoi_luong_phut)
            .InclusiveBetween(1, 600).WithMessage("Thời lượng buổi tập từ 1 đến 600 phút.");
        RuleFor(x => x.phien_ban).GreaterThanOrEqualTo(1).WithMessage("Thiếu phiên bản của kế hoạch đang xem.");
    }

    private static bool GioHopLeDa(string? g) =>
        TimeOnly.TryParseExact(g, "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out _);

    private static bool TroiLuoi(string g)
    {
        var gio = TimeOnly.ParseExact(g, "HH:mm", CultureInfo.InvariantCulture);
        return gio.Minute % GioBoiSoPhut == 0 && gio >= GioSomNhat;
    }
}
