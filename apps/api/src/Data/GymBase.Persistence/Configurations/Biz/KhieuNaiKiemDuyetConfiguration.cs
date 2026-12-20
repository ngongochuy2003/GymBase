using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GymBase.Persistence.Configurations.Biz;

/// <summary>Bảng <c>khieu_nai_kiem_duyet</c>: yêu cầu xem xét lại từ chủ sở hữu tệp.</summary>
public sealed class KhieuNaiKiemDuyetConfiguration : IEntityTypeConfiguration<khieu_nai_kiem_duyet>
{
    public void Configure(EntityTypeBuilder<khieu_nai_kiem_duyet> builder)
    {
        builder.ToTable(nameof(khieu_nai_kiem_duyet), table =>
        {
            table.HasEnumCheck(e => e.trang_thai);
        });

        builder.Property(e => e.ly_do).AsText();
        builder.Property(e => e.trang_thai).AsEnumString(20).HasDefaultValue(TrangThaiKhieuNai.moi);
        builder.Property(e => e.ghi_chu_xu_ly).AsText();

        builder.HasIndex(e => new { e.tep_tin_id, e.nguoi_khieu_nai_id }).IsUnique();
        builder.HasIndex(e => new { e.trang_thai, e.ngay_tao });

        builder.HasRestrictForeignKey(typeof(tep_tin), e => e.tep_tin_id);
        builder.HasRestrictForeignKey(typeof(tai_khoan), e => e.nguoi_khieu_nai_id);
        builder.HasRestrictForeignKey(typeof(tai_khoan), e => e.nguoi_xu_ly_id);
    }
}
