using FluentValidation;
using GymBase.Base.Validation;
using GymBase.Entities.Biz.Enums;

namespace GymBase.BLThongBao.BLDotThongBao;

/// <summary>Một đợt thông báo Admin đã gửi.</summary>
/// <param name="so_nguoi_nhan">Số người đã được tạo thông báo; còn tăng khi <c>trang_thai</c> chưa là <c>hoan_tat</c>.</param>
public sealed record DotThongBaoDto(
    Guid id,
    string tieu_de,
    string noi_dung,
    string nhom_nhan,
    string trang_thai,
    int so_nguoi_nhan,
    string? nguoi_tao_ten,
    DateTime ngay_tao,
    DateTime? ngay_hoan_tat);

/// <summary>Body gửi thông báo cho nhiều người.</summary>
public sealed class DotThongBaoCreateDto
{
    public string tieu_de { get; init; } = string.Empty;

    public string noi_dung { get; init; } = string.Empty;

    /// <summary><c>tat_ca</c>, <c>pt</c> hoặc <c>hoc_vien</c>; người có cả hai vai trò thuộc cả hai nhóm.</summary>
    public string nhom_nhan { get; init; } = string.Empty;
}

public sealed class DotThongBaoCreateValidator : AppValidator<DotThongBaoCreateDto>
{
    public DotThongBaoCreateValidator()
    {
        RuleFor(x => x.tieu_de).NotEmpty().MaximumLength(100).WithName("Tiêu đề");
        RuleFor(x => x.noi_dung).NotEmpty().MaximumLength(500).WithName("Nội dung");
        RuleFor(x => x.nhom_nhan).Must(n => Enum.GetNames<NhomNhanThongBao>().Contains(n)).WithMessage("Nhóm nhận không hợp lệ.");
    }
}
