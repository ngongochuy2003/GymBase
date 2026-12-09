using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GymBase.Persistence.Configurations.Biz;

/// <summary>
/// Bảng <c>cuoc_tro_chuyen</c>. <c>ma_hoi_thoai_doi</c> unique để một cặp tài khoản chỉ có một chat trực tiếp;
/// MySQL cho phép nhiều NULL nên chat nhóm để trống.
/// </summary>
public sealed class CuocTroChuyenConfiguration : IEntityTypeConfiguration<cuoc_tro_chuyen>
{
    public void Configure(EntityTypeBuilder<cuoc_tro_chuyen> builder)
    {
        builder.ToTable(nameof(cuoc_tro_chuyen), table =>
        {
            table.HasEnumCheck(e => e.loai_cuoc_tro_chuyen);
            table.HasEnumCheck(e => e.trang_thai_hoi_thoai);
            table.HasCheckConstraint(
                "CK_cuoc_tro_chuyen_ma_hoi_thoai_doi",
                $"`loai_cuoc_tro_chuyen` <> '{nameof(LoaiCuocTroChuyen.truc_tiep)}' OR `ma_hoi_thoai_doi` IS NOT NULL");
        });

        builder.Property(e => e.loai_cuoc_tro_chuyen).AsEnumString(12);
        builder.Property(e => e.ma_hoi_thoai_doi).HasMaxLength(80);
        builder.Property(e => e.ten_nhom).HasMaxLength(120);
        builder.Property(e => e.trang_thai_hoi_thoai).AsEnumString(20)
            .HasDefaultValue(TrangThaiHoiThoai.da_chap_nhan).HasSentinel(TrangThaiHoiThoai.da_chap_nhan);

        builder.Property(e => e.thu_tu_cuoi)
            .Metadata.SetAfterSaveBehavior(PropertySaveBehavior.Ignore);

        builder.HasIndex(e => e.ma_hoi_thoai_doi).IsUnique();

        // Một lộ trình chỉ có một Nhóm chat; chat 1-1 để NULL (MySQL cho phép nhiều NULL).
        builder.HasIndex(e => e.lo_trinh_id).IsUnique();
        builder.HasRestrictForeignKey(typeof(lo_trinh), e => e.lo_trinh_id);

        builder.HasRestrictForeignKey(typeof(tai_khoan), e => e.nguoi_khoi_tao_id);
    }
}
