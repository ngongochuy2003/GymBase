using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.Entities.DI;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GymBase.Persistence.Configurations.Biz;

/// <summary>
/// Bảng <c>ho_so_nguoi_dung</c>. Khóa chính là <c>tai_khoan_id</c> kiêm khóa ngoại, nên mỗi tài khoản đúng một hồ sơ.
/// </summary>
public sealed class HoSoNguoiDungConfiguration : IEntityTypeConfiguration<ho_so_nguoi_dung>
{
    public void Configure(EntityTypeBuilder<ho_so_nguoi_dung> builder)
    {
        builder.ToTable(nameof(ho_so_nguoi_dung), table =>
        {
            table.HasEnumCheck(e => e.loai_nguoi_dung);
            table.HasEnumCheck(e => e.gioi_tinh);
            table.HasEnumCheck(e => e.che_do_hien_thi);
        });

        builder.HasKey(e => e.tai_khoan_id);

        builder.Property(e => e.loai_nguoi_dung).AsEnumString(12);
        builder.Property(e => e.ten_hien_thi).HasMaxLength(100);
        builder.Property(e => e.gioi_thieu).AsText();
        builder.Property(e => e.gioi_tinh).AsEnumString(14);
        builder.Property(e => e.ten_nguoi_dung).HasMaxLength(30);
        builder.Property(e => e.lien_ket).AsJsonOrText();
        builder.Property(e => e.che_do_hien_thi).AsEnumString(20).HasDefaultValue(CheDoHienThi.cong_khai);
        builder.Property(e => e.cong_khai_chi_so).HasDefaultValue(false);
        builder.Property(e => e.cho_phep_ket_ban).HasDefaultValue(true).HasSentinel(true);
        builder.Property(e => e.cho_phep_theo_doi).HasDefaultValue(true).HasSentinel(true);
        builder.Property(e => e.nguoi_tao).HasMaxLength(100);
        builder.Property(e => e.nguoi_chinh_sua).HasMaxLength(100);

        builder.HasIndex(e => new { e.loai_nguoi_dung, e.khu_vuc_hoat_dong_id });
        builder.HasIndex(e => e.ten_nguoi_dung).IsUnique();

        builder.HasRestrictForeignKey(typeof(tai_khoan), e => e.tai_khoan_id);
        builder.HasRestrictForeignKey(typeof(tep_tin), e => e.anh_dai_dien_tep_tin_id);
        builder.HasRestrictForeignKey(typeof(tep_tin), e => e.anh_dai_dien_cho_duyet_tep_tin_id);
        builder.HasRestrictForeignKey(typeof(tep_tin), e => e.anh_bia_tep_tin_id);
        builder.HasRestrictForeignKey(typeof(danh_muc), e => e.muc_tieu_tap_luyen_id);
        builder.HasRestrictForeignKey(typeof(danh_muc), e => e.trinh_do_tap_id);
        builder.HasRestrictForeignKey(typeof(danh_muc), e => e.khu_vuc_hoat_dong_id);
    }
}
