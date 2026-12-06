using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GymBase.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ThemLoaiThongBaoKetBan : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_thong_bao_loai_thong_bao",
                table: "thong_bao");

            migrationBuilder.DropCheckConstraint(
                name: "CK_cai_dat_thong_bao_loai_thong_bao",
                table: "cai_dat_thong_bao");

            migrationBuilder.AddCheckConstraint(
                name: "CK_thong_bao_loai_thong_bao",
                table: "thong_bao",
                sql: "`loai_thong_bao` IN ('nhac_an', 'nhac_tap', 'tin_nhan', 'danh_gia', 'loi_moi_lo_trinh', 'check_in', 'nhac_can_nang', 'nhac_anh_co_the', 'cap_nhat_lo_trinh', 'loi_moi_ket_ban', 'chap_nhan_ket_ban')");

            migrationBuilder.AddCheckConstraint(
                name: "CK_cai_dat_thong_bao_loai_thong_bao",
                table: "cai_dat_thong_bao",
                sql: "`loai_thong_bao` IN ('nhac_an', 'nhac_tap', 'tin_nhan', 'danh_gia', 'loi_moi_lo_trinh', 'check_in', 'nhac_can_nang', 'nhac_anh_co_the', 'cap_nhat_lo_trinh', 'loi_moi_ket_ban', 'chap_nhan_ket_ban')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_thong_bao_loai_thong_bao",
                table: "thong_bao");

            migrationBuilder.DropCheckConstraint(
                name: "CK_cai_dat_thong_bao_loai_thong_bao",
                table: "cai_dat_thong_bao");

            migrationBuilder.AddCheckConstraint(
                name: "CK_thong_bao_loai_thong_bao",
                table: "thong_bao",
                sql: "`loai_thong_bao` IN ('nhac_an', 'nhac_tap', 'tin_nhan', 'danh_gia', 'loi_moi_lo_trinh', 'check_in', 'nhac_can_nang', 'nhac_anh_co_the', 'cap_nhat_lo_trinh')");

            migrationBuilder.AddCheckConstraint(
                name: "CK_cai_dat_thong_bao_loai_thong_bao",
                table: "cai_dat_thong_bao",
                sql: "`loai_thong_bao` IN ('nhac_an', 'nhac_tap', 'tin_nhan', 'danh_gia', 'loi_moi_lo_trinh', 'check_in', 'nhac_can_nang', 'nhac_anh_co_the', 'cap_nhat_lo_trinh')");
        }
    }
}
