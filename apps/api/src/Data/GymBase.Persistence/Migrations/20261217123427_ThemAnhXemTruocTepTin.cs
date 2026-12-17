using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GymBase.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ThemAnhXemTruocTepTin : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "co_anh_xem_truoc",
                table: "tep_tin",
                type: "tinyint(1)",
                nullable: false,
                defaultValue: false);

            // Xếp ảnh và video đã có vào hàng đợi để worker tạo ảnh xem trước (ảnh được mã hóa lại một lần nữa, không đổi nội dung).
            migrationBuilder.Sql(@"UPDATE tep_tin SET trang_thai_xu_ly = 'cho_xu_ly'
                WHERE trang_thai IN ('da_tai_len', 'da_lien_ket')
                  AND loai_mime IN ('image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "co_anh_xem_truoc",
                table: "tep_tin");
        }
    }
}
