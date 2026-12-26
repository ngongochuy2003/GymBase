using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GymBase.Persistence.Configurations.Biz;

/// <summary>Bảng <c>kiem_duyet_job</c>: hàng đợi kiểm duyệt bền vững trên MySQL, đảm bảo idempotency theo phiên bản tệp.</summary>
public sealed class KiemDuyetJobConfiguration : IEntityTypeConfiguration<kiem_duyet_job>
{
    public void Configure(EntityTypeBuilder<kiem_duyet_job> builder)
    {
        builder.ToTable(nameof(kiem_duyet_job), table =>
        {
            table.HasEnumCheck(e => e.trang_thai);
            table.HasCheckConstraint("CK_kiem_duyet_job_so_lan_thu", "`so_lan_thu` >= 0");
        });

        builder.Property(e => e.object_version_hash).HasMaxLength(128);
        builder.Property(e => e.policy_version).HasMaxLength(32);
        builder.Property(e => e.trang_thai).AsEnumString(16).HasDefaultValue(TrangThaiJobKiemDuyet.cho);
        builder.Property(e => e.lock_token).HasMaxLength(64);
        builder.Property(e => e.loi_cuoi).AsText();

        builder.HasIndex(e => new { e.tep_tin_id, e.object_version_hash, e.policy_version }).IsUnique();
        builder.HasIndex(e => new { e.trang_thai, e.thoi_diem_chay_tiep, e.ngay_tao });
        builder.HasIndex(e => new { e.trang_thai, e.lease_until });

        builder.HasRestrictForeignKey(typeof(tep_tin), e => e.tep_tin_id);
    }
}
