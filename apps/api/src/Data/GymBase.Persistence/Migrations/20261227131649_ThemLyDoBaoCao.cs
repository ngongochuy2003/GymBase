using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GymBase.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ThemLyDoBaoCao : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_bao_cao_vi_pham_ly_do",
                table: "bao_cao_vi_pham");

            migrationBuilder.AddCheckConstraint(
                name: "CK_bao_cao_vi_pham_ly_do",
                table: "bao_cao_vi_pham",
                sql: "`ly_do` IN ('spam', 'gia_mao', 'quay_roi', 'noi_dung_xau', 'khac', 'an_toan_tre_em', 'tinh_duc', 'nguy_hiem', 'suc_khoe_sai_lech', 'lua_dao', 'rieng_tu', 'ban_quyen', 'quan_he_pt')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_bao_cao_vi_pham_ly_do",
                table: "bao_cao_vi_pham");

            migrationBuilder.AddCheckConstraint(
                name: "CK_bao_cao_vi_pham_ly_do",
                table: "bao_cao_vi_pham",
                sql: "`ly_do` IN ('spam', 'gia_mao', 'quay_roi', 'noi_dung_xau', 'khac')");
        }
    }
}
