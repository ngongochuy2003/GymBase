using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using GymBase.Entities.DI;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GymBase.Persistence.Configurations.Biz;

/// <summary>Bảng <c>lo_trinh</c>.</summary>
public sealed class LoTrinhConfiguration : IEntityTypeConfiguration<lo_trinh>
{
    public void Configure(EntityTypeBuilder<lo_trinh> builder)
    {
        builder.ToTable(nameof(lo_trinh), table =>
        {
            table.HasEnumCheck(e => e.loai_lo_trinh);
            table.HasEnumCheck(e => e.trang_thai);
            table.HasCheckConstraint("CK_lo_trinh_ngay", "`ngay_ket_thuc` IS NULL OR `ngay_ket_thuc` >= `ngay_bat_dau`");
            table.HasCheckConstraint("CK_lo_trinh_phien_ban", "`phien_ban` >= 1");
        });

        builder.ConfigureAudit();
        builder.Property(e => e.loai_lo_trinh).AsEnumString(8);
        builder.Property(e => e.ten_lo_trinh).HasMaxLength(160);
        builder.Property(e => e.mo_ta).AsText();
        builder.Property(e => e.trang_thai).AsEnumString(16);
        builder.Property(e => e.ly_do_dong).AsText();

        builder.HasIndex(e => new { e.pt_id, e.trang_thai });

        builder.HasRestrictForeignKey(typeof(tai_khoan), e => e.pt_id);
        builder.HasRestrictForeignKey(typeof(tai_khoan), e => e.nguoi_tao_id);
        builder.HasRestrictForeignKey(typeof(tai_khoan), e => e.nguoi_dong_id);
        builder.HasRestrictForeignKey(typeof(danh_muc), e => e.muc_tieu_id);
        builder.HasRestrictForeignKey(typeof(tep_tin), e => e.anh_bia_tep_tin_id);
    }
}
