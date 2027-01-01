using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GymBase.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ThemXoaTaiKhoan : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_lich_su_chinh_sua_hanh_dong",
                table: "lich_su_chinh_sua");

            migrationBuilder.AddColumn<DateTime>(
                name: "ngay_xoa",
                table: "tai_khoan",
                type: "datetime(6)",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ngay_xoa",
                table: "ho_so_nguoi_dung",
                type: "datetime(6)",
                nullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "CK_lich_su_chinh_sua_hanh_dong",
                table: "lich_su_chinh_sua",
                sql: "`hanh_dong` IN ('tao', 'cap_nhat', 'danh_gia', 'xac_nhan', 'xu_ly_khieu_nai', 'xu_ly_bao_cao', 'kiem_duyet', 'xem_tep_rieng_tu', 'huy', 'ket_thuc', 'duyet', 'tu_choi', 'thu_hoi_xac_minh', 'khoa', 'mo_khoa', 'dat_lai_mat_khau', 'thu_hoi_phien', 'an', 'hien', 'gan_goi', 'gui_thong_bao', 'bat_hai_lop', 'tat_hai_lop', 'xoa')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_lich_su_chinh_sua_hanh_dong",
                table: "lich_su_chinh_sua");

            migrationBuilder.DropColumn(
                name: "ngay_xoa",
                table: "tai_khoan");

            migrationBuilder.DropColumn(
                name: "ngay_xoa",
                table: "ho_so_nguoi_dung");

            migrationBuilder.AddCheckConstraint(
                name: "CK_lich_su_chinh_sua_hanh_dong",
                table: "lich_su_chinh_sua",
                sql: "`hanh_dong` IN ('tao', 'cap_nhat', 'danh_gia', 'xac_nhan', 'xu_ly_khieu_nai', 'xu_ly_bao_cao', 'kiem_duyet', 'xem_tep_rieng_tu', 'huy', 'ket_thuc', 'duyet', 'tu_choi', 'thu_hoi_xac_minh', 'khoa', 'mo_khoa', 'dat_lai_mat_khau', 'thu_hoi_phien', 'an', 'hien', 'gan_goi', 'gui_thong_bao', 'bat_hai_lop', 'tat_hai_lop')");
        }
    }
}
