using GymBase.Entities.Biz;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GymBase.Persistence.Configurations.Biz;

/// <summary>Bảng <c>chung_chi_pt</c>.</summary>
public sealed class ChungChiPtConfiguration : IEntityTypeConfiguration<chung_chi_pt>
{
    public void Configure(EntityTypeBuilder<chung_chi_pt> builder)
    {
        builder.ToTable(nameof(chung_chi_pt));

        builder.ConfigureAudit();
        builder.Property(e => e.ten).HasMaxLength(160);
        builder.Property(e => e.don_vi_cap).HasMaxLength(160);

        builder.HasIndex(e => new { e.ho_so_id, e.thu_tu });
        builder.HasIndex(e => e.tep_tin_id).IsUnique();

        builder.HasRestrictForeignKey(typeof(ho_so_pt), e => e.ho_so_id);
        builder.HasRestrictForeignKey(typeof(tep_tin), e => e.tep_tin_id);
    }
}
