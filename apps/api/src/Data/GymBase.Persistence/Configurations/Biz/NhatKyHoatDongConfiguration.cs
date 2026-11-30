using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GymBase.Persistence.Configurations.Biz;

/// <summary>Bảng <c>nhat_ky_hoat_dong</c>: ảnh bữa ăn gắn qua <c>tep_tin</c>, mỗi lần sửa hoặc đánh giá ghi vào lịch sử.</summary>
public sealed class NhatKyHoatDongConfiguration : IEntityTypeConfiguration<nhat_ky_hoat_dong>
{
    public void Configure(EntityTypeBuilder<nhat_ky_hoat_dong> builder)
    {
        builder.ToTable(nameof(nhat_ky_hoat_dong), table =>
        {
            table.HasEnumCheck(e => e.loai_hoat_dong);
            table.HasEnumCheck(e => e.trang_thai);
            table.HasEnumCheck(e => e.ket_qua);
            table.HasCheckConstraint("CK_nhat_ky_hoat_dong_lan_sua", "`phien_ban` >= 1");
            table.HasCheckConstraint("CK_nhat_ky_hoat_dong_phien_ban", "`phien_ban_ke_hoach` IS NULL OR `phien_ban_ke_hoach` >= 1");
        });

        builder.ConfigureAudit();
        builder.Property(e => e.loai_hoat_dong).AsEnumString(16);
        builder.Property(e => e.noi_dung).AsText();
        builder.Property(e => e.chi_tiet).AsJsonText();
        builder.Property(e => e.trang_thai).AsEnumString(24);
        builder.Property(e => e.nhan_xet).AsText();
        builder.Property(e => e.ket_qua).AsEnumString(16);
        builder.Property(e => e.phien_ban).HasDefaultValue(1).HasSentinel(1);

        builder.HasIndex(e => new { e.hoc_vien_id, e.ngay_hoat_dong }).IsDescending(false, true);
        builder.HasIndex(e => new { e.lo_trinh_thanh_vien_id, e.trang_thai });
        builder.HasIndex(e => new { e.lich_nhiem_vu_id, e.ngay_hoat_dong });

        // Gửi hai lần (mạng chậm) cũng chỉ có một check-in cho một nhiệm vụ trong một ngày; hoạt động phát sinh (NULL) không bị chặn.
        builder.HasIndex(e => new { e.lo_trinh_thanh_vien_id, e.lich_nhiem_vu_id, e.ngay_hoat_dong }).IsUnique();

        builder.HasRestrictForeignKey(typeof(lo_trinh_thanh_vien), e => e.lo_trinh_thanh_vien_id);
        builder.HasRestrictForeignKey(typeof(lich_nhiem_vu), e => e.lich_nhiem_vu_id);
        builder.HasRestrictForeignKey(typeof(tai_khoan), e => e.hoc_vien_id);
        builder.HasRestrictForeignKey(typeof(tai_khoan), e => e.nguoi_danh_gia_id);
    }
}
