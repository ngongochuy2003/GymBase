using GymBase.Entities.Biz;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GymBase.Persistence.Configurations.Biz;

/// <summary>Bảng <c>goi_dich_vu</c>.</summary>
public sealed class GoiDichVuConfiguration : IEntityTypeConfiguration<goi_dich_vu>
{
    public void Configure(EntityTypeBuilder<goi_dich_vu> builder)
    {
        builder.ToTable(nameof(goi_dich_vu), table =>
        {
            table.HasCheckConstraint("CK_goi_dich_vu_so_lo_trinh_pt", "`so_lo_trinh_pt_toi_da` IS NULL OR `so_lo_trinh_pt_toi_da` >= 0");
            table.HasCheckConstraint("CK_goi_dich_vu_so_lo_trinh_tu_tao", "`so_lo_trinh_tu_tao_toi_da` IS NULL OR `so_lo_trinh_tu_tao_toi_da` >= 0");
            table.HasCheckConstraint("CK_goi_dich_vu_so_tuan_tu_tao", "`so_tuan_tu_tao_toi_da` IS NULL OR `so_tuan_tu_tao_toi_da` >= 0");
        });

        builder.ConfigureAudit();
        builder.Property(e => e.ma).HasMaxLength(20);
        builder.Property(e => e.ten).HasMaxLength(100);

        builder.HasIndex(e => e.ma).IsUnique();
    }
}
