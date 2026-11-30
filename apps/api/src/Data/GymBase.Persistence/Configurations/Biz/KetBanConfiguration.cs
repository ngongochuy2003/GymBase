using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GymBase.Persistence.Configurations.Biz;

/// <summary>Bảng <c>ket_ban</c>. Mỗi cặp chỉ có một lời mời hoặc quan hệ còn hiệu lực, kể cả gửi ngược chiều.</summary>
public sealed class KetBanConfiguration : IEntityTypeConfiguration<ket_ban>
{
    public void Configure(EntityTypeBuilder<ket_ban> builder)
    {
        builder.ToTable(nameof(ket_ban), table =>
        {
            table.HasEnumCheck(e => e.trang_thai);
            table.HasCheckConstraint("CK_ket_ban_khac_tai_khoan", "`nguoi_gui_id` <> `nguoi_nhan_id`");
        });

        builder.Property(e => e.trang_thai).AsEnumString(20);

        // LEAST/GREATEST sắp thứ tự cặp ID, nên A gửi B và B gửi A ra cùng một khóa.
        builder.HasUniqueComputedColumn(
            "cap_dang_mo",
            73,
            $"IF(`trang_thai` IN ('{nameof(TrangThaiKetBan.cho_phan_hoi)}', '{nameof(TrangThaiKetBan.da_chap_nhan)}'), CONCAT(LEAST(`nguoi_gui_id`, `nguoi_nhan_id`), '|', GREATEST(`nguoi_gui_id`, `nguoi_nhan_id`)), NULL)");
        builder.HasIndex(e => new { e.nguoi_gui_id, e.trang_thai });
        builder.HasIndex(e => new { e.nguoi_nhan_id, e.trang_thai });

        builder.HasRestrictForeignKey(typeof(tai_khoan), e => e.nguoi_gui_id);
        builder.HasRestrictForeignKey(typeof(tai_khoan), e => e.nguoi_nhan_id);
    }
}
