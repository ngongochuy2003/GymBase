using GymBase.Entities.Auth;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GymBase.Persistence.Configurations.Auth;

/// <summary>Bảng <c>khang_cao</c>.</summary>
public sealed class KhangCaoConfiguration : IEntityTypeConfiguration<khang_cao>
{
    public void Configure(EntityTypeBuilder<khang_cao> builder)
    {
        builder.ToTable(nameof(khang_cao));

        builder.Property(e => e.noi_dung).HasMaxLength(1000);
        builder.Property(e => e.phan_hoi).HasMaxLength(500);
        builder.Property(e => e.trang_thai).HasConversion<string>().HasMaxLength(20);

        builder.HasIndex(e => new { e.tai_khoan_id, e.ngay_tao });
        builder.HasIndex(e => new { e.trang_thai, e.ngay_tao });

        builder.HasOne<tai_khoan>()
            .WithMany()
            .HasForeignKey(e => e.tai_khoan_id)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
