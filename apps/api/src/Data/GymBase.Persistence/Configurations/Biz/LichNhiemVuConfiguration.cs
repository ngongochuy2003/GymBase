using GymBase.Entities.Biz;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GymBase.Persistence.Configurations.Biz;

/// <summary>Bảng <c>lich_nhiem_vu</c>. <c>chi_tiet</c> phải đúng schema theo loại nhiệm vụ, do service kiểm tra.</summary>
public sealed class LichNhiemVuConfiguration : IEntityTypeConfiguration<lich_nhiem_vu>
{
    public void Configure(EntityTypeBuilder<lich_nhiem_vu> builder)
    {
        builder.ToTable(nameof(lich_nhiem_vu), table =>
        {
            table.HasEnumCheck(e => e.loai_nhiem_vu);
            table.HasEnumCheck(e => e.trang_thai);
            table.HasCheckConstraint("CK_lich_nhiem_vu_nhac_truoc", "`nhac_truoc_phut` >= 0");
            table.HasCheckConstraint("CK_lich_nhiem_vu_cac_thu", "JSON_TYPE(`cac_thu_trong_tuan`) = 'ARRAY'");
            table.HasCheckConstraint("CK_lich_nhiem_vu_tuan", "`tuan` IS NULL OR `tuan` >= 1");
            table.HasCheckConstraint("CK_lich_nhiem_vu_chu_ky", "`chu_ky_tuan` >= 1");
        });

        builder.ConfigureAudit();
        builder.Property(e => e.loai_nhiem_vu).AsEnumString(16);
        builder.Property(e => e.tieu_de).HasMaxLength(160);
        builder.Property(e => e.cac_thu_trong_tuan).AsJson();
        builder.Property(e => e.mui_gio).HasMaxLength(64);
        builder.Property(e => e.chi_tiet).AsJsonText();
        builder.Property(e => e.trang_thai).AsEnumString(16);
        builder.Property(e => e.chu_ky_tuan).HasDefaultValue(1).HasSentinel(1);

        builder.HasIndex(e => new { e.lo_trinh_id, e.trang_thai });

        builder.HasRestrictForeignKey(typeof(lo_trinh), e => e.lo_trinh_id);
    }
}
