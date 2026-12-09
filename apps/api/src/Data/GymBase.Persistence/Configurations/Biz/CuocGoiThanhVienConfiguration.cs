using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GymBase.Persistence.Configurations.Biz;

/// <summary>
/// Bảng <c>cuoc_goi_thanh_vien</c>: khóa chính kép (cuộc gọi, tài khoản). Cột sinh <c>tai_khoan_dang_noi</c> kèm unique index:
/// một người chỉ ở (da_vao) một cuộc gọi, nên hai cuộc gọi đến cùng lúc không cùng nghe được (báo bận không bị đua).
/// </summary>
public sealed class CuocGoiThanhVienConfiguration : IEntityTypeConfiguration<cuoc_goi_thanh_vien>
{
    public void Configure(EntityTypeBuilder<cuoc_goi_thanh_vien> builder)
    {
        builder.ToTable(nameof(cuoc_goi_thanh_vien), table => table.HasEnumCheck(e => e.trang_thai));

        builder.HasKey(e => new { e.cuoc_goi_id, e.tai_khoan_id });
        builder.Property(e => e.trang_thai).AsEnumString(16);

        builder.HasUniqueComputedColumn(
            "tai_khoan_dang_noi",
            36,
            $"IF(`trang_thai` = '{nameof(TrangThaiThanhVienCuocGoi.da_vao)}', `tai_khoan_id`, NULL)");
        builder.HasIndex(e => new { e.tai_khoan_id, e.trang_thai });

        builder.HasRestrictForeignKey(typeof(cuoc_goi), e => e.cuoc_goi_id);
        builder.HasRestrictForeignKey(typeof(tai_khoan), e => e.tai_khoan_id);
    }
}
