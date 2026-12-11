using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GymBase.Persistence.Configurations.Biz;

/// <summary>Bảng <c>cam_xuc_tin_nhan</c>: khóa chính kép (tin, tài khoản).</summary>
public sealed class CamXucTinNhanConfiguration : IEntityTypeConfiguration<cam_xuc_tin_nhan>
{
    public void Configure(EntityTypeBuilder<cam_xuc_tin_nhan> builder)
    {
        builder.ToTable(nameof(cam_xuc_tin_nhan));

        builder.HasKey(e => new { e.tin_nhan_id, e.tai_khoan_id });

        builder.Property(e => e.cam_xuc).HasMaxLength(16);

        builder.HasRestrictForeignKey(typeof(tin_nhan), e => e.tin_nhan_id);
        builder.HasRestrictForeignKey(typeof(tai_khoan), e => e.tai_khoan_id);
    }
}
