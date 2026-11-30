using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GymBase.Persistence.Configurations.Biz;

/// <summary>Bảng <c>lo_trinh_nhap</c>.</summary>
public sealed class LoTrinhNhapConfiguration : IEntityTypeConfiguration<lo_trinh_nhap>
{
    public void Configure(EntityTypeBuilder<lo_trinh_nhap> builder)
    {
        builder.ToTable(nameof(lo_trinh_nhap));

        builder.ConfigureAudit();
        builder.Property(e => e.du_lieu).AsJsonText();

        builder.HasIndex(e => e.nguoi_tao_id).IsUnique();

        builder.HasRestrictForeignKey(typeof(tai_khoan), e => e.nguoi_tao_id);
    }
}
