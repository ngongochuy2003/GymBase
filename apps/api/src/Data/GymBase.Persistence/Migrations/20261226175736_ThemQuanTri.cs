using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GymBase.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ThemQuanTri : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_thong_bao_loai_thong_bao",
                table: "thong_bao");

            migrationBuilder.DropCheckConstraint(
                name: "CK_lich_su_chinh_sua_hanh_dong",
                table: "lich_su_chinh_sua");

            migrationBuilder.DropCheckConstraint(
                name: "CK_lich_su_chinh_sua_loai_doi_tuong",
                table: "lich_su_chinh_sua");

            migrationBuilder.DropCheckConstraint(
                name: "CK_cai_dat_thong_bao_loai_thong_bao",
                table: "cai_dat_thong_bao");

            migrationBuilder.AddColumn<bool>(
                name: "hai_lop_bat",
                table: "tai_khoan",
                type: "tinyint(1)",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "hai_lop_bi_mat",
                table: "tai_khoan",
                type: "varchar(255)",
                maxLength: 255,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<long>(
                name: "hai_lop_buoc_cuoi",
                table: "tai_khoan",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ly_do_khoa",
                table: "tai_khoan",
                type: "varchar(500)",
                maxLength: 500,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<DateTime>(
                name: "ngay_khoa",
                table: "tai_khoan",
                type: "datetime(6)",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "dot_thong_bao",
                columns: table => new
                {
                    Id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    tieu_de = table.Column<string>(type: "varchar(160)", maxLength: 160, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    noi_dung = table.Column<string>(type: "text", nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    nhom_nhan = table.Column<string>(type: "varchar(16)", maxLength: 16, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    trang_thai = table.Column<string>(type: "varchar(16)", maxLength: 16, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    con_tro = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    so_nguoi_nhan = table.Column<int>(type: "int", nullable: false),
                    nguoi_tao_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_tao = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    ngay_hoan_tat = table.Column<DateTime>(type: "datetime(6)", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_dot_thong_bao", x => x.Id);
                    table.CheckConstraint("CK_dot_thong_bao_nhom_nhan", "`nhom_nhan` IN ('tat_ca', 'pt', 'hoc_vien')");
                    table.CheckConstraint("CK_dot_thong_bao_trang_thai", "`trang_thai` IN ('cho_gui', 'dang_gui', 'hoan_tat')");
                    table.ForeignKey(
                        name: "FK_dot_thong_bao_tai_khoan_nguoi_tao_id",
                        column: x => x.nguoi_tao_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddCheckConstraint(
                name: "CK_thong_bao_loai_thong_bao",
                table: "thong_bao",
                sql: "`loai_thong_bao` IN ('nhac_an', 'nhac_tap', 'tin_nhan', 'danh_gia', 'loi_moi_lo_trinh', 'check_in', 'nhac_can_nang', 'nhac_anh_co_the', 'cap_nhat_lo_trinh', 'loi_moi_ket_ban', 'chap_nhan_ket_ban', 'xac_minh_pt', 'he_thong')");

            migrationBuilder.CreateIndex(
                name: "IX_tai_khoan_ngay_tao",
                table: "tai_khoan",
                column: "ngay_tao");

            migrationBuilder.CreateIndex(
                name: "IX_lich_su_chinh_sua_ngay_thuc_hien",
                table: "lich_su_chinh_sua",
                column: "ngay_thuc_hien",
                descending: new bool[0]);

            migrationBuilder.AddCheckConstraint(
                name: "CK_lich_su_chinh_sua_hanh_dong",
                table: "lich_su_chinh_sua",
                sql: "`hanh_dong` IN ('tao', 'cap_nhat', 'danh_gia', 'xac_nhan', 'xu_ly_khieu_nai', 'xu_ly_bao_cao', 'kiem_duyet', 'xem_tep_rieng_tu', 'huy', 'ket_thuc', 'duyet', 'tu_choi', 'thu_hoi_xac_minh', 'khoa', 'mo_khoa', 'dat_lai_mat_khau', 'thu_hoi_phien', 'an', 'hien', 'gan_goi', 'gui_thong_bao', 'bat_hai_lop', 'tat_hai_lop')");

            migrationBuilder.AddCheckConstraint(
                name: "CK_lich_su_chinh_sua_loai_doi_tuong",
                table: "lich_su_chinh_sua",
                sql: "`loai_doi_tuong` IN ('nhat_ky_hoat_dong', 'lo_trinh', 'lich_nhiem_vu', 'bao_cao_vi_pham', 'tep_tin', 'khieu_nai_kiem_duyet', 'tai_khoan', 'ho_so_pt', 'bai_viet', 'tuong_tac_bai_viet', 'danh_muc', 'goi_dich_vu', 'tai_khoan_goi', 'dot_thong_bao')");

            migrationBuilder.AddCheckConstraint(
                name: "CK_cai_dat_thong_bao_loai_thong_bao",
                table: "cai_dat_thong_bao",
                sql: "`loai_thong_bao` IN ('nhac_an', 'nhac_tap', 'tin_nhan', 'danh_gia', 'loi_moi_lo_trinh', 'check_in', 'nhac_can_nang', 'nhac_anh_co_the', 'cap_nhat_lo_trinh', 'loi_moi_ket_ban', 'chap_nhan_ket_ban', 'xac_minh_pt', 'he_thong')");

            migrationBuilder.CreateIndex(
                name: "IX_dot_thong_bao_nguoi_tao_id",
                table: "dot_thong_bao",
                column: "nguoi_tao_id");

            migrationBuilder.CreateIndex(
                name: "IX_dot_thong_bao_trang_thai_ngay_tao",
                table: "dot_thong_bao",
                columns: new[] { "trang_thai", "ngay_tao" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "dot_thong_bao");

            migrationBuilder.DropCheckConstraint(
                name: "CK_thong_bao_loai_thong_bao",
                table: "thong_bao");

            migrationBuilder.DropIndex(
                name: "IX_tai_khoan_ngay_tao",
                table: "tai_khoan");

            migrationBuilder.DropIndex(
                name: "IX_lich_su_chinh_sua_ngay_thuc_hien",
                table: "lich_su_chinh_sua");

            migrationBuilder.DropCheckConstraint(
                name: "CK_lich_su_chinh_sua_hanh_dong",
                table: "lich_su_chinh_sua");

            migrationBuilder.DropCheckConstraint(
                name: "CK_lich_su_chinh_sua_loai_doi_tuong",
                table: "lich_su_chinh_sua");

            migrationBuilder.DropCheckConstraint(
                name: "CK_cai_dat_thong_bao_loai_thong_bao",
                table: "cai_dat_thong_bao");

            migrationBuilder.DropColumn(
                name: "hai_lop_bat",
                table: "tai_khoan");

            migrationBuilder.DropColumn(
                name: "hai_lop_bi_mat",
                table: "tai_khoan");

            migrationBuilder.DropColumn(
                name: "hai_lop_buoc_cuoi",
                table: "tai_khoan");

            migrationBuilder.DropColumn(
                name: "ly_do_khoa",
                table: "tai_khoan");

            migrationBuilder.DropColumn(
                name: "ngay_khoa",
                table: "tai_khoan");

            migrationBuilder.AddCheckConstraint(
                name: "CK_thong_bao_loai_thong_bao",
                table: "thong_bao",
                sql: "`loai_thong_bao` IN ('nhac_an', 'nhac_tap', 'tin_nhan', 'danh_gia', 'loi_moi_lo_trinh', 'check_in', 'nhac_can_nang', 'nhac_anh_co_the', 'cap_nhat_lo_trinh', 'loi_moi_ket_ban', 'chap_nhan_ket_ban')");

            migrationBuilder.AddCheckConstraint(
                name: "CK_lich_su_chinh_sua_hanh_dong",
                table: "lich_su_chinh_sua",
                sql: "`hanh_dong` IN ('tao', 'cap_nhat', 'danh_gia', 'xac_nhan', 'xu_ly_khieu_nai', 'xu_ly_bao_cao', 'kiem_duyet', 'xem_tep_rieng_tu', 'huy', 'ket_thuc')");

            migrationBuilder.AddCheckConstraint(
                name: "CK_lich_su_chinh_sua_loai_doi_tuong",
                table: "lich_su_chinh_sua",
                sql: "`loai_doi_tuong` IN ('nhat_ky_hoat_dong', 'lo_trinh', 'lich_nhiem_vu', 'bao_cao_vi_pham', 'tep_tin', 'khieu_nai_kiem_duyet')");

            migrationBuilder.AddCheckConstraint(
                name: "CK_cai_dat_thong_bao_loai_thong_bao",
                table: "cai_dat_thong_bao",
                sql: "`loai_thong_bao` IN ('nhac_an', 'nhac_tap', 'tin_nhan', 'danh_gia', 'loi_moi_lo_trinh', 'check_in', 'nhac_can_nang', 'nhac_anh_co_the', 'cap_nhat_lo_trinh', 'loi_moi_ket_ban', 'chap_nhan_ket_ban')");
        }
    }
}
