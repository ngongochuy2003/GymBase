using FluentValidation;
using GymBase.Base.Validation;
using GymBase.Entities.Biz.Enums;

namespace GymBase.BLBiz.BaiViet;

public sealed class BaiVietCreateValidator : AppValidator<BaiVietCreateDto>
{
    public const int MaxMediaCount = 10;
    public const int MaxContentLength = 5000;
    internal const string ThieuNoiDung = "Bài viết phải có nội dung văn bản hoặc ít nhất một ảnh/video.";

    private static readonly HashSet<string> ValidVisibilities = new(StringComparer.OrdinalIgnoreCase)
    {
        nameof(CheDoHienThi.cong_khai),
        nameof(CheDoHienThi.nguoi_theo_doi),
        nameof(CheDoHienThi.rieng_tu),
        "public",
        "followers",
        "private",
    };

    private static readonly HashSet<string> ValidPostTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        nameof(LoaiBaiViet.van_ban),
        nameof(LoaiBaiViet.hinh_anh),
        nameof(LoaiBaiViet.video),
        nameof(LoaiBaiViet.hon_hop),
    };

    public BaiVietCreateValidator()
    {
        RuleFor(x => x.noi_dung)
            .MaximumLength(MaxContentLength)
            .WithName("Nội dung");

        RuleFor(x => x)
            .Must(HasContentOrMedia)
            .WithMessage(ThieuNoiDung)
            .OverridePropertyName(nameof(BaiVietCreateDto.noi_dung));

        RuleFor(x => x.che_do_hien_thi)
            .NotEmpty()
            .Must(v => ValidVisibilities.Contains(v.Trim()))
            .WithMessage("Chế độ hiển thị không hợp lệ.")
            .WithName("Chế độ hiển thị");

        RuleFor(x => x.loai_bai_viet)
            .Must(v => string.IsNullOrWhiteSpace(v) || ValidPostTypes.Contains(v.Trim()))
            .WithMessage("Loại bài viết không hợp lệ.")
            .WithName("Loại bài viết");

        RuleFor(x => x.chu_de)
            .MaximumLength(32)
            .WithName("Chủ đề");

        RuleFor(x => x)
            .Must(x => (x.hinh_anh_urls?.Count ?? 0) + (x.file_ids?.Count ?? 0) <= MaxMediaCount)
            .WithMessage($"Chỉ được đính kèm tối đa {MaxMediaCount} ảnh/video.")
            .OverridePropertyName(nameof(BaiVietCreateDto.file_ids));

        RuleFor(x => x.ma_bai_client)
            .Must(ma => ma is null || ma.Value.Version == 7)
            .WithMessage("Mã bài viết phải là UUID v7.")
            .WithName("Mã bài viết");

        RuleFor(x => x.hinh_anh_urls)
            .Must(list => list is null || list.All(u =>
                string.IsNullOrWhiteSpace(u) || u.StartsWith("http://", StringComparison.OrdinalIgnoreCase)
                || u.StartsWith("https://", StringComparison.OrdinalIgnoreCase)))
            .WithMessage("Đường dẫn ảnh/video phải bắt đầu bằng http hoặc https. Tệp tải lên dùng file_ids.")
            .WithName("Ảnh/video đính kèm");
    }

    private static bool HasContentOrMedia(BaiVietCreateDto dto)
    {
        var hasText = ChuNhap.CoChu(dto.noi_dung);
        var hasMedia = (dto.hinh_anh_urls is { Count: > 0 } && dto.hinh_anh_urls.Any(u => !string.IsNullOrWhiteSpace(u)))
                       || dto.file_ids is { Count: > 0 };
        return hasText || hasMedia;
    }
}

public sealed class BaiVietUpdateValidator : AppValidator<BaiVietUpdateDto>
{
    private static readonly HashSet<string> ValidVisibilities = new(StringComparer.OrdinalIgnoreCase)
    {
        nameof(CheDoHienThi.cong_khai),
        nameof(CheDoHienThi.nguoi_theo_doi),
        nameof(CheDoHienThi.rieng_tu),
        "public",
        "followers",
        "private",
    };

    private static readonly HashSet<string> ValidStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        nameof(TrangThaiBaiViet.nhap),
        nameof(TrangThaiBaiViet.da_dang),
        nameof(TrangThaiBaiViet.an),
        nameof(TrangThaiBaiViet.go_bo),
    };

    public BaiVietUpdateValidator()
    {
        RuleFor(x => x.noi_dung)
            .MaximumLength(BaiVietCreateValidator.MaxContentLength)
            .WithName("Nội dung");

        RuleFor(x => x.che_do_hien_thi)
            .NotEmpty()
            .Must(v => ValidVisibilities.Contains(v.Trim()))
            .WithMessage("Chế độ hiển thị không hợp lệ.")
            .WithName("Chế độ hiển thị");

        RuleFor(x => x.trang_thai)
            .NotEmpty()
            .Must(v => ValidStatuses.Contains(v.Trim()))
            .WithMessage("Trạng thái bài viết không hợp lệ.")
            .WithName("Trạng thái");
    }
}

public sealed class BinhLuanCreateValidator : AppValidator<BinhLuanCreateDto>
{
    public BinhLuanCreateValidator()
    {
        RuleFor(x => x.noi_dung)
            .Must(ChuNhap.CoChu).WithMessage("Nhập nội dung bình luận.")
            .MaximumLength(2000)
            .WithName("Nội dung bình luận");

        RuleFor(x => x.ma_binh_luan_client)
            .Must(ma => ma is null || ma.Value.Version == 7)
            .WithMessage("Mã bình luận phải là UUID v7.")
            .WithName("Mã bình luận");
    }
}
