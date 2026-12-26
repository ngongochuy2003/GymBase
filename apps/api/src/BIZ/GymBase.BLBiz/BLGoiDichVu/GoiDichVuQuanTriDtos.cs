using FluentValidation;
using GymBase.Base.Validation;
using GymBase.BLBiz.BLNguoiDung;

namespace GymBase.BLBiz.BLGoiDichVu;

/// <summary>Gói dịch vụ trong trang quản trị. Hạn mức null là không giới hạn, 0 là không được dùng.</summary>
/// <param name="mac_dinh">Gói mọi tài khoản dùng khi chưa được gán gói nào.</param>
/// <param name="so_nguoi_dung">Số tài khoản đang được gán gói này; gói mặc định thì không đếm ở đây (xem trang tổng quan).</param>
public sealed record GoiDichVuDto(
    Guid id,
    string ma,
    string ten,
    int? so_lo_trinh_pt_toi_da,
    int? so_lo_trinh_tu_tao_toi_da,
    int? so_tuan_tu_tao_toi_da,
    bool mac_dinh,
    int so_nguoi_dung,
    int sap_het_han);

/// <summary>Phần chung của body thêm và sửa gói.</summary>
public abstract class GoiDichVuLuuDto
{
    public string ten { get; init; } = string.Empty;

    public int? so_lo_trinh_pt_toi_da { get; init; }

    public int? so_lo_trinh_tu_tao_toi_da { get; init; }

    public int? so_tuan_tu_tao_toi_da { get; init; }
}

public sealed class GoiDichVuCreateDto : GoiDichVuLuuDto
{
    /// <summary>Mã code, không đổi được sau khi tạo.</summary>
    public string ma { get; init; } = string.Empty;
}

public sealed class GoiDichVuUpdateDto : GoiDichVuLuuDto;

/// <summary>Body gán gói cho một tài khoản, thay cho gói đang dùng.</summary>
public sealed class GanGoiDto
{
    public Guid tai_khoan_id { get; init; }

    /// <summary>Ngày cuối cùng còn dùng được (giờ Việt Nam); null là không thời hạn.</summary>
    public DateOnly? den_ngay { get; init; }
}

/// <summary>Một tài khoản đang dùng gói.</summary>
public sealed record TaiKhoanDungGoiDto(NguoiDungNganDto? tai_khoan, Guid tai_khoan_id, DateTime ngay_bat_dau, DateTime? ngay_ket_thuc);

/// <summary>Gói một tài khoản đang dùng hoặc từng dùng.</summary>
public sealed record GoiCuaTaiKhoanDto(string ma, string ten, DateTime? ngay_bat_dau, DateTime? ngay_ket_thuc, bool dang_dung);

public sealed class GoiDichVuCreateValidator : AppValidator<GoiDichVuCreateDto>
{
    public GoiDichVuCreateValidator()
    {
        RuleFor(x => x.ma).NotEmpty().MaximumLength(20).Matches("^[a-z0-9_]+$")
            .WithMessage("Mã gói chỉ gồm chữ thường không dấu, số và gạch dưới.").WithName("Mã gói");
        Include(new GoiDichVuLuuValidator<GoiDichVuCreateDto>());
    }
}

public sealed class GoiDichVuUpdateValidator : AppValidator<GoiDichVuUpdateDto>
{
    public GoiDichVuUpdateValidator() => Include(new GoiDichVuLuuValidator<GoiDichVuUpdateDto>());
}

/// <summary>Quy tắc chung; lớp con đăng ký với DI, lớp này chỉ được Include.</summary>
internal sealed class GoiDichVuLuuValidator<T> : AppValidator<T> where T : GoiDichVuLuuDto
{
    private const int HanMucToiDa = 10_000;

    public GoiDichVuLuuValidator()
    {
        RuleFor(x => x.ten).NotEmpty().MaximumLength(100).WithName("Tên gói");
        RuleFor(x => x.so_lo_trinh_pt_toi_da).InclusiveBetween(0, HanMucToiDa).WithName("Số lộ trình PT");
        RuleFor(x => x.so_lo_trinh_tu_tao_toi_da).InclusiveBetween(0, HanMucToiDa).WithName("Số lộ trình tự tạo");
        RuleFor(x => x.so_tuan_tu_tao_toi_da).InclusiveBetween(0, HanMucToiDa).WithName("Số tuần tự tạo");
    }
}
