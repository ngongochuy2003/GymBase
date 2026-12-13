using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GymBase.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ThemChiMucTinNhanNguoiGui : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateIndex(
                name: "IX_tin_nhan_nguoi_gui_id_ngay_gui",
                table: "tin_nhan",
                columns: new[] { "nguoi_gui_id", "ngay_gui" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_tin_nhan_nguoi_gui_id_ngay_gui",
                table: "tin_nhan");
        }
    }
}
