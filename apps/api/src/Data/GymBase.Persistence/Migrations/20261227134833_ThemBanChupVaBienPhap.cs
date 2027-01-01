using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GymBase.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ThemBanChupVaBienPhap : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ban_chup",
                table: "bao_cao_vi_pham",
                type: "longtext",
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "bien_phap",
                table: "bao_cao_vi_pham",
                type: "varchar(32)",
                maxLength: 32,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddCheckConstraint(
                name: "CK_bao_cao_vi_pham_bien_phap",
                table: "bao_cao_vi_pham",
                sql: "`bien_phap` IN ('an_noi_dung', 'khoa_tai_khoan', 'an_va_khoa', 'khac')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_bao_cao_vi_pham_bien_phap",
                table: "bao_cao_vi_pham");

            migrationBuilder.DropColumn(
                name: "ban_chup",
                table: "bao_cao_vi_pham");

            migrationBuilder.DropColumn(
                name: "bien_phap",
                table: "bao_cao_vi_pham");
        }
    }
}
