using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GymBase.Persistence.Configurations.Biz;

/// <summary>Bảng <c>chi_so_co_the</c>. Chỉ xét chia sẻ cho PT khi gắn <c>lo_trinh_thanh_vien_id</c>.</summary>
public sealed class ChiSoCoTheConfiguration : IEntityTypeConfiguration<chi_so_co_the>
{
    public void Configure(EntityTypeBuilder<chi_so_co_the> builder)
    {
        builder.ToTable(nameof(chi_so_co_the), table =>
        {
            table.HasEnumCheck(e => e.che_do_xem_anh);
            table.HasCheckConstraint("CK_chi_so_co_the_can_nang", "`can_nang_kg` IS NULL OR `can_nang_kg` > 0");
            table.HasCheckConstraint("CK_chi_so_co_the_chieu_cao", "`chieu_cao_cm` IS NULL OR `chieu_cao_cm` > 0");
            table.HasCheckConstraint("CK_chi_so_co_the_ty_le_mo", "`ty_le_mo_pct` IS NULL OR `ty_le_mo_pct` BETWEEN 0 AND 100");
        });

        builder.Property(e => e.can_nang_kg).HasPrecision(6, 2);
        builder.Property(e => e.chieu_cao_cm).HasPrecision(5, 1);
        builder.Property(e => e.ty_le_mo_pct).HasPrecision(5, 2);
        builder.Property(e => e.ghi_chu).AsText();
        builder.Property(e => e.che_do_xem_anh).AsEnumString(12).HasDefaultValue(CheDoXemAnh.rieng_tu);

        builder.HasIndex(e => new { e.hoc_vien_id, e.ngay_do }).IsDescending(false, true);
        builder.HasIndex(e => new { e.lo_trinh_thanh_vien_id, e.ngay_do }).IsDescending(false, true);

        builder.HasRestrictForeignKey(typeof(tai_khoan), e => e.hoc_vien_id);
        builder.HasRestrictForeignKey(typeof(lo_trinh_thanh_vien), e => e.lo_trinh_thanh_vien_id);
        builder.HasRestrictForeignKey(typeof(lich_nhiem_vu), e => e.lich_nhiem_vu_id);
        builder.HasRestrictForeignKey(typeof(tai_khoan), e => e.nguoi_nhap_id);
    }
}
