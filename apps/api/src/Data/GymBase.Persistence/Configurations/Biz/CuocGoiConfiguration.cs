using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GymBase.Persistence.Configurations.Biz;

/// <summary>
/// Bảng <c>cuoc_goi</c>. Cột sinh <c>cuoc_tro_chuyen_song</c> kèm unique index: mỗi hội thoại chỉ có một cuộc gọi chưa kết thúc,
/// nên hai người gọi nhau cùng lúc không tạo được hai cuộc. <c>(nguoi_goi_id, ma_client)</c> unique để bấm gọi lại không tạo trùng.
/// </summary>
public sealed class CuocGoiConfiguration : IEntityTypeConfiguration<cuoc_goi>
{
    public void Configure(EntityTypeBuilder<cuoc_goi> builder)
    {
        builder.ToTable(nameof(cuoc_goi), table =>
        {
            table.HasEnumCheck(e => e.loai);
            table.HasEnumCheck(e => e.trang_thai);
            table.HasEnumCheck(e => e.ket_qua);
        });

        builder.Property(e => e.loai).AsEnumString(8);
        builder.Property(e => e.trang_thai).AsEnumString(12);
        builder.Property(e => e.ket_qua).AsEnumString(12);

        builder.HasUniqueComputedColumn(
            "cuoc_tro_chuyen_song",
            36,
            $"IF(`trang_thai` <> '{nameof(TrangThaiCuocGoi.ket_thuc)}', `cuoc_tro_chuyen_id`, NULL)");
        builder.HasIndex(e => new { e.nguoi_goi_id, e.ma_client }).IsUnique();
        // Worker tìm cuộc gọi quá hạn đổ chuông; đếm cuộc gọi đã bắt đầu của một tài khoản (giới hạn tốc độ).
        builder.HasIndex(e => new { e.trang_thai, e.ngay_het_han });
        builder.HasIndex(e => new { e.nguoi_goi_id, e.ngay_tao });

        builder.HasRestrictForeignKey(typeof(cuoc_tro_chuyen), e => e.cuoc_tro_chuyen_id);
        builder.HasRestrictForeignKey(typeof(tai_khoan), e => e.nguoi_goi_id);
    }
}
