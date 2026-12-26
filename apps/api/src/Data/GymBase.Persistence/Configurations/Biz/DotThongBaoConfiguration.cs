using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GymBase.Persistence.Configurations.Biz;

public sealed class DotThongBaoConfiguration : IEntityTypeConfiguration<dot_thong_bao>
{
    public void Configure(EntityTypeBuilder<dot_thong_bao> builder)
    {
        builder.ToTable(nameof(dot_thong_bao), table =>
        {
            table.HasEnumCheck(e => e.nhom_nhan);
            table.HasEnumCheck(e => e.trang_thai);
        });

        builder.Property(e => e.tieu_de).HasMaxLength(160);
        builder.Property(e => e.noi_dung).AsText();
        builder.Property(e => e.nhom_nhan).AsEnumString(16);
        builder.Property(e => e.trang_thai).AsEnumString(16);

        builder.HasIndex(e => new { e.trang_thai, e.ngay_tao });
        builder.HasRestrictForeignKey(typeof(tai_khoan), e => e.nguoi_tao_id);
    }
}
