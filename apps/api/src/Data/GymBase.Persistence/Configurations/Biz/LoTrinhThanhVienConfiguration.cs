using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GymBase.Persistence.Configurations.Biz;

/// <summary>Bảng <c>lo_trinh_thanh_vien</c>. Mỗi học viên chỉ có một dòng còn mở trong một lộ trình.</summary>
public sealed class LoTrinhThanhVienConfiguration : IEntityTypeConfiguration<lo_trinh_thanh_vien>
{
    public void Configure(EntityTypeBuilder<lo_trinh_thanh_vien> builder)
    {
        builder.ToTable(nameof(lo_trinh_thanh_vien), table =>
        {
            table.HasEnumCheck(e => e.trang_thai);
            table.HasEnumCheck(e => e.chi_so_muc_tieu);
            table.HasCheckConstraint("CK_lo_trinh_thanh_vien_pham_vi", "JSON_TYPE(`pham_vi_chia_se`) = 'ARRAY'");
        });

        builder.ConfigureAudit();
        builder.Property(e => e.trang_thai).AsEnumString(20);
        builder.Property(e => e.pham_vi_chia_se).AsJson();
        builder.Property(e => e.chi_so_muc_tieu).AsEnumString(20);
        builder.Property(e => e.gia_tri_bat_dau).HasPrecision(6, 2);
        builder.Property(e => e.gia_tri_muc_tieu).HasPrecision(6, 2);
        builder.Property(e => e.loi_nhan).AsText();
        builder.Property(e => e.ly_do_ket_thuc).AsText();

        builder.HasUniqueComputedColumn(
            "cap_thanh_vien_dang_mo",
            73,
            $"IF(`trang_thai` IN ('{nameof(TrangThaiThanhVien.cho_chap_nhan)}', '{nameof(TrangThaiThanhVien.tham_gia)}'), CONCAT(`lo_trinh_id`, '|', `hoc_vien_id`), NULL)");
        builder.HasIndex(e => new { e.lo_trinh_id, e.trang_thai });
        builder.HasIndex(e => new { e.hoc_vien_id, e.trang_thai });

        builder.HasRestrictForeignKey(typeof(lo_trinh), e => e.lo_trinh_id);
        builder.HasRestrictForeignKey(typeof(tai_khoan), e => e.hoc_vien_id);
    }
}
