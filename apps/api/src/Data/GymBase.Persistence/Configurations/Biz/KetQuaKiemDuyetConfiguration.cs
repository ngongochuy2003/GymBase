using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GymBase.Persistence.Configurations.Biz;

/// <summary>Bảng <c>ket_qua_kiem_duyet</c>: lịch sử điểm AI và quyết định kiểm duyệt của AI hoặc quản trị viên.</summary>
public sealed class KetQuaKiemDuyetConfiguration : IEntityTypeConfiguration<ket_qua_kiem_duyet>
{
    public void Configure(EntityTypeBuilder<ket_qua_kiem_duyet> builder)
    {
        builder.ToTable(nameof(ket_qua_kiem_duyet), table =>
        {
            table.HasEnumCheck(e => e.quyet_dinh);
            table.HasCheckConstraint("CK_ket_qua_kiem_duyet_diem", "`diem_toi_da` >= 0 AND `diem_toi_da` <= 1");
        });

        builder.Property(e => e.model_version).HasMaxLength(64);
        builder.Property(e => e.policy_version).HasMaxLength(32);
        builder.Property(e => e.ma_ly_do).HasMaxLength(64);
        builder.Property(e => e.moc_thoi_gian_gan_co).AsJsonText();
        builder.Property(e => e.quyet_dinh).AsEnumString(24);
        builder.Property(e => e.ghi_chu).AsText();

        builder.HasIndex(e => new { e.tep_tin_id, e.ngay_duyet }).IsDescending(false, true);
        builder.HasIndex(e => new { e.quyet_dinh, e.diem_toi_da }).IsDescending(false, true);

        builder.HasRestrictForeignKey(typeof(tep_tin), e => e.tep_tin_id);
        builder.HasRestrictForeignKey(typeof(tai_khoan), e => e.nguoi_duyet_id);
    }
}
