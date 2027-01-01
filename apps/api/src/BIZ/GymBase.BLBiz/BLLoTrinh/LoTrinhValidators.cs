using System.Globalization;
using FluentValidation;
using GymBase.Base.Validation;
using GymBase.Entities.Biz.Enums;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>
/// Quy tắc dữ liệu nhập của <see cref="LoTrinhTaoDto"/> không cần đọc database. Mã mục tiêu, bạn bè, quyền PT và hạn mức do
/// <see cref="LoTrinhService"/> kiểm sau bước này.
/// </summary>
public sealed class LoTrinhTaoValidator : AppValidator<LoTrinhTaoDto>
{
    public const int SoTuanNhoNhat = 4;
    public const int SoTuanLonNhat = 24;
    /// <summary>49 học viên cộng PT là 50 người, mức tối đa của Nhóm chat (docs/architecture/nhan-tin-goi-dien.md, mục 3).</summary>
    internal const int ThanhVienToiDa = 49;
    private const int CanNangToiThieu = 20;
    private const int CanNangToiDa = 300;

    // Mã trong danh mục muc_tieu_tap_luyen quyết định chiều của cân nặng; mã khác thì tăng hay giảm đều được.
    private const string MucTieuGiamMo = "giam_mo";
    private const string MucTieuTangCo = "tang_co";

    public LoTrinhTaoValidator(TimeProvider timeProvider)
    {
        LoTrinhNoiDungRules.ApDung(this);
        RuleFor(x => x.so_tuan).InclusiveBetween(SoTuanNhoNhat, SoTuanLonNhat)
            .WithMessage($"Số tuần từ {SoTuanNhoNhat} đến {SoTuanLonNhat}.");
        RuleFor(x => x.ma_lo_trinh_client).Must(ma => ma is null || ma.Value.Version == 7)
            .WithMessage("Mã lộ trình phải là UUID v7.");

        // Chặn trên để ngày kết thúc không tràn kiểu DateOnly.
        RuleFor(x => x.ngay_bat_dau)
            .Must(ngay => ngay >= LichNhiemVuCalculator.BLNgayVietNam(timeProvider.GetUtcNow().UtcDateTime))
            .WithMessage("Ngày bắt đầu từ hôm nay trở đi.")
            .Must(ngay => ngay.Year < 3000).WithMessage("Ngày bắt đầu không hợp lệ.");

        // TODO(CHISO): mới nhận cân nặng; thêm ty_le_mo khi có thiết kế.
        RuleFor(x => x.chi_so_muc_tieu)
            .Must(chiSo => chiSo is null || chiSo == nameof(ChiSoMucTieu.can_nang))
            .WithMessage("Chỉ số mục tiêu chỉ nhận can_nang.");
        RuleFor(x => x).Must(x => x.chi_so_muc_tieu is null
                ? x.gia_tri_bat_dau is null && x.gia_tri_muc_tieu is null
                : x.gia_tri_bat_dau is not null && x.gia_tri_muc_tieu is not null)
            .OverridePropertyName(nameof(LoTrinhTaoDto.gia_tri_muc_tieu))
            .WithMessage("Mục tiêu theo chỉ số cần đủ chỉ số, giá trị bắt đầu và giá trị mục tiêu.");
        RuleFor(x => x.gia_tri_bat_dau).InclusiveBetween(CanNangToiThieu, CanNangToiDa)
            .When(x => x.gia_tri_bat_dau is not null).WithMessage($"Cân nặng từ {CanNangToiThieu} đến {CanNangToiDa} kg.");
        RuleFor(x => x.gia_tri_muc_tieu).InclusiveBetween(CanNangToiThieu, CanNangToiDa)
            .When(x => x.gia_tri_muc_tieu is not null).WithMessage($"Cân nặng từ {CanNangToiThieu} đến {CanNangToiDa} kg.");

        RuleFor(x => x.gia_tri_muc_tieu).Must((x, dich) => dich < x.gia_tri_bat_dau)
            .When(x => x.muc_tieu == MucTieuGiamMo && x is { gia_tri_bat_dau: not null, gia_tri_muc_tieu: not null })
            .WithMessage("Mục tiêu giảm mỡ cần cân nặng mục tiêu thấp hơn cân nặng hiện tại.");
        RuleFor(x => x.gia_tri_muc_tieu).Must((x, dich) => dich > x.gia_tri_bat_dau)
            .When(x => x.muc_tieu == MucTieuTangCo && x is { gia_tri_bat_dau: not null, gia_tri_muc_tieu: not null })
            .WithMessage("Mục tiêu tăng cơ cần cân nặng mục tiêu cao hơn cân nặng hiện tại.");

        RuleFor(x => x).Must(LoTrinhNoiDungRules.CoNoiDung)
            .OverridePropertyName(nameof(LoTrinhTaoDto.bua_an)).WithMessage(LoTrinhNoiDungRules.ThieuNoiDung);

        RuleFor(x => x.hoc_vien_ids).NotEmpty().WithMessage("Chọn ít nhất một học viên.")
            .Must(ids => ids.Count <= ThanhVienToiDa).WithMessage($"Tối đa {ThanhVienToiDa} học viên.")
            .Must(ids => ids.Distinct().Count() == ids.Count).WithMessage("Danh sách học viên bị trùng.");

        RuleFor(x => x).Must(x => x.lich_tap is null || x.lich_tap.All(t => t is null || (t.tuan >= 1 && t.tuan <= x.so_tuan)))
            .OverridePropertyName(nameof(LoTrinhTaoDto.lich_tap)).WithMessage("Tuần tập nằm ngoài lộ trình.");
    }
}

/// <summary>
/// Quy tắc của <see cref="LoTrinhSuaDto"/>. Số tuần của lộ trình, mã mục tiêu và ảnh do <see cref="SuaLoTrinhService"/> kiểm.
/// </summary>
public sealed class LoTrinhSuaValidator : AppValidator<LoTrinhSuaDto>
{
    public LoTrinhSuaValidator()
    {
        LoTrinhNoiDungRules.ApDung(this);
        RuleFor(x => x.phien_ban).GreaterThanOrEqualTo(1).WithMessage("Thiếu phiên bản của kế hoạch đang sửa.");
    }
}

/// <summary>Quy tắc chung của tên, mục tiêu, ghi chú, bữa ăn, lịch tập và theo dõi định kỳ.</summary>
public static class LoTrinhNoiDungRules
{
    public const int BuaAnToiDa = 6;
    private const int BaiTapToiDa = 30;

    internal const string ThieuNoiDung = "Thêm ít nhất một bữa ăn, một buổi tập hoặc một mục theo dõi định kỳ.";

    public static void ApDung<T>(AbstractValidator<T> v)
        where T : INoiDungLoTrinhDto
    {
        v.RuleFor(x => x.ten_lo_trinh).NotEmpty().WithMessage("Nhập tên lộ trình.")
            .MaximumLength(100).WithMessage("Tên lộ trình tối đa 100 ký tự.");
        v.RuleFor(x => x.muc_tieu).NotEmpty().WithMessage("Chọn mục tiêu.");
        v.RuleFor(x => x.mo_ta).MaximumLength(300).WithMessage("Mô tả lộ trình tối đa 300 ký tự.");
        v.RuleFor(x => x.can_nang_moi_tuan).InclusiveBetween(1, 3).WithMessage("Ghi cân nặng từ 1 đến 3 lần mỗi tuần.");
        v.RuleFor(x => x.anh_moi_may_tuan).Must(chuKy => chuKy is null or 1 or 2 or 4).WithMessage("Chu kỳ chụp ảnh là 1, 2 hoặc 4 tuần.");

        v.RuleFor(x => x.bua_an).NotNull().WithMessage("Thiếu danh sách bữa ăn.")
            .Must(bua => bua.Count <= BuaAnToiDa).WithMessage($"Tối đa {BuaAnToiDa} bữa.");
        v.RuleForEach(x => x.bua_an).NotNull().WithMessage("Bữa ăn không hợp lệ.").ChildRules(bua =>
        {
            bua.RuleFor(b => b.ten).NotEmpty().WithMessage("Nhập tên bữa ăn.")
                .MaximumLength(40).WithMessage("Tên bữa ăn tối đa 40 ký tự.");
            bua.RuleFor(b => b.gio).Must(LaGio).WithMessage("Giờ dạng HH:mm.");
            bua.RuleFor(b => b.mo_ta).MaximumLength(300).WithMessage("Mô tả bữa ăn tối đa 300 ký tự.");
            bua.RuleFor(b => b.kcal).InclusiveBetween(0, 9999).WithMessage("Năng lượng bữa ăn từ 0 đến 9999 kcal.");
        });

        v.RuleFor(x => x.lich_tap).NotNull().WithMessage("Thiếu lịch tập.")
            .Must(tuan => KhongTrung(tuan, t => t.tuan)).WithMessage("Lịch tập bị trùng tuần.");
        v.RuleForEach(x => x.lich_tap).NotNull().WithMessage("Tuần tập không hợp lệ.").ChildRules(tuan =>
        {
            tuan.RuleFor(t => t.buoi).NotNull().WithMessage("Thiếu danh sách buổi tập của tuần.")
                .Must(buoi => KhongTrung(buoi, b => b.thu)).WithMessage("Mỗi thứ chỉ một buổi tập.");
            tuan.RuleForEach(t => t.buoi).NotNull().WithMessage("Buổi tập không hợp lệ.").ChildRules(buoi =>
            {
                buoi.RuleFor(b => b.thu).InclusiveBetween(1, 7).WithMessage("Thứ của buổi tập không hợp lệ.");
                buoi.RuleFor(b => b.ten).NotEmpty().WithMessage("Nhập tên buổi tập.")
                    .MaximumLength(60).WithMessage("Tên buổi tập tối đa 60 ký tự.");
                buoi.RuleFor(b => b.gio).Must(LaGio).WithMessage("Giờ dạng HH:mm.");
                buoi.RuleFor(b => b.nhom_co).MaximumLength(100).WithMessage("Nhóm cơ tối đa 100 ký tự.");
                buoi.RuleFor(b => b.thoi_luong_phut).NotNull().WithMessage("Nhập thời lượng buổi tập.")
                    .InclusiveBetween(1, 600).WithMessage("Thời lượng buổi tập từ 1 đến 600 phút.");
                buoi.RuleFor(b => b.bai_tap)
                    .Must(bai => bai is { Count: > 0 }).WithMessage("Thêm ít nhất một bài tập cho buổi tập.")
                    .Must(bai => bai is null || bai.Count <= BaiTapToiDa)
                    .WithMessage($"Tối đa {BaiTapToiDa} bài tập mỗi buổi.");
                buoi.RuleForEach(b => b.bai_tap).NotNull().WithMessage("Bài tập không hợp lệ.").ChildRules(bai =>
                {
                    bai.RuleFor(b => b.ten).NotEmpty().WithMessage("Nhập tên bài tập.")
                        .MaximumLength(100).WithMessage("Tên bài tập tối đa 100 ký tự.");
                    bai.RuleFor(b => b.so_set).InclusiveBetween(1, 99).WithMessage("Số set từ 1 đến 99.");
                    bai.RuleFor(b => b.so_lan).MaximumLength(40).WithMessage("Số lần mỗi set tối đa 40 ký tự.");
                    bai.RuleFor(b => b.link).MaximumLength(500).WithMessage("Link tối đa 500 ký tự.")
                        .Must(LaLinkHttps).WithMessage("Link phải bắt đầu bằng https.");
                });
            });
        });
    }

    /// <summary>Có ít nhất một bữa ăn, buổi tập hoặc mục theo dõi định kỳ.</summary>
    internal static bool CoNoiDung(INoiDungLoTrinhDto dto) =>
        dto.bua_an is { Count: > 0 }
        || dto.lich_tap?.Any(tuan => tuan?.buoi is { Count: > 0 }) == true
        || dto.can_nang_moi_tuan is not null
        || dto.anh_moi_may_tuan is not null;

    /// <summary>Đọc giờ <c>HH:mm</c> đã qua validator.</summary>
    internal static TimeOnly DocGio(string gio) => TimeOnly.ParseExact(gio, "HH:mm", CultureInfo.InvariantCulture);

    // Danh sách null và phần tử null có câu lỗi riêng nên bỏ qua ở đây.
    private static bool KhongTrung<T>(IEnumerable<T?>? danhSach, Func<T, int> khoa) where T : class
    {
        var cacKhoa = (danhSach ?? []).OfType<T>().Select(khoa).ToList();
        return cacKhoa.Distinct().Count() == cacKhoa.Count;
    }

    private static bool LaGio(string? gio) =>
        TimeOnly.TryParseExact(gio, "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out _);

    private static bool LaLinkHttps(string? link) =>
        string.IsNullOrWhiteSpace(link) || (Uri.TryCreate(link.Trim(), UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps);
}

/// <summary>Đóng lộ trình: chọn hoàn thành hoặc thất bại và bắt buộc lý do tối đa 300 ký tự.</summary>
public sealed class DongLoTrinhValidator : AppValidator<DongLoTrinhDto>
{
    public const int LyDoToiDa = 300;

    public DongLoTrinhValidator()
    {
        RuleFor(x => x.ket_qua)
            .Must(k => k is nameof(TrangThaiLoTrinh.hoan_thanh) or nameof(TrangThaiLoTrinh.that_bai))
            .WithMessage("Chọn hoàn thành hoặc thất bại.");
        RuleFor(x => x.ly_do)
            .Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("Nhập lý do đóng lộ trình.")
            .Must(l => l.Trim().Length <= LyDoToiDa).WithMessage($"Lý do tối đa {LyDoToiDa} ký tự.");
    }
}
