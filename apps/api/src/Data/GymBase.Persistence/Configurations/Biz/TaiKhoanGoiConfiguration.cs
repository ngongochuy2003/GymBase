using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GymBase.Persistence.Configurations.Biz;

/// <summary>Bảng <c>tai_khoan_goi</c>.</summary>
public sealed class TaiKhoanGoiConfiguration : IEntityTypeConfiguration<tai_khoan_goi>
{
    public void Configure(EntityTypeBuilder<tai_khoan_goi> builder)
    {
        builder.ToTable(nameof(tai_khoan_goi), table =>
            table.HasCheckConstraint("CK_tai_khoan_goi_ngay", "`ngay_ket_thuc` IS NULL OR `ngay_ket_thuc` > `ngay_bat_dau`"));

        builder.ConfigureAudit();

        builder.HasIndex(e => new { e.tai_khoan_id, e.ngay_ket_thuc });

        builder.HasRestrictForeignKey(typeof(tai_khoan), e => e.tai_khoan_id);
        builder.HasRestrictForeignKey(typeof(goi_dich_vu), e => e.goi_dich_vu_id);
    }
}
