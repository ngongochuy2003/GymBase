using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GymBase.Persistence.Configurations.Biz;

/// <summary>Bảng <c>bai_viet_luu</c>: khóa chính kép, đọc theo người lưu từ mới đến cũ.</summary>
public sealed class BaiVietLuuConfiguration : IEntityTypeConfiguration<bai_viet_luu>
{
    public void Configure(EntityTypeBuilder<bai_viet_luu> builder)
    {
        builder.ToTable(nameof(bai_viet_luu));

        builder.HasKey(e => new { e.tai_khoan_id, e.bai_viet_id });

        builder.HasIndex(e => new { e.tai_khoan_id, e.ngay_luu }).IsDescending(false, true);

        builder.HasRestrictForeignKey(typeof(tai_khoan), e => e.tai_khoan_id);
        builder.HasRestrictForeignKey(typeof(bai_viet), e => e.bai_viet_id);
    }
}
