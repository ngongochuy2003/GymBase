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

            // Không đổi trạng thái xử lý của tệp cũ ở đây: worker tự làm bù ảnh xem trước cho tệp chưa có (co_anh_xem_truoc = false),
            // để bản API cũ còn chạy lúc migrate không nhặt nhầm video và xóa mất.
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
