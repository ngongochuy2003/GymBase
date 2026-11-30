using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GymBase.Persistence.Configurations.Biz;

/// <summary>Bảng <c>ho_so_pt</c>: khóa chính <c>ho_so_id</c> kiêm khóa ngoại tới hồ sơ.</summary>
public sealed class HoSoPtConfiguration : IEntityTypeConfiguration<ho_so_pt>
{
    public void Configure(EntityTypeBuilder<ho_so_pt> builder)
    {
        builder.ToTable(nameof(ho_so_pt), table =>
        {
            table.HasEnumCheck(e => e.hinh_thuc_huan_luyen);
            table.HasEnumCheck(e => e.trang_thai_xac_minh);
            table.HasCheckConstraint("CK_ho_so_pt_kinh_nghiem", "`so_nam_kinh_nghiem` IS NULL OR `so_nam_kinh_nghiem` >= 0");
        });

        builder.HasKey(e => e.ho_so_id);

        builder.Property(e => e.chuyen_mon).AsJson();
        builder.Property(e => e.hinh_thuc_huan_luyen).AsEnumString(12);
        builder.Property(e => e.trang_thai_xac_minh).AsEnumString(20);
        builder.Property(e => e.ly_do_tu_choi).AsText();
        builder.Property(e => e.nguoi_tao).HasMaxLength(100);
        builder.Property(e => e.nguoi_chinh_sua).HasMaxLength(100);

        builder.HasIndex(e => e.trang_thai_xac_minh);

        builder.HasRestrictForeignKey(typeof(ho_so_nguoi_dung), e => e.ho_so_id);
        builder.HasRestrictForeignKey(typeof(tai_khoan), e => e.nguoi_xac_minh_id);
    }
}
