using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GymBase.Persistence.Migrations
{
    /// <summary>
    /// Phần B của database/diagrams/12-thay-doi-schema.md: lộ trình, thành viên, nháp; bỏ kết nối PT, gói buổi và buổi tập.
    /// Phần kiểm tra, các cột thay thế và trigger trong <c>Down</c> được sửa tay.
    /// </summary>
    public partial class ChuyenSangLoTrinh : Migration
    {
        /// <summary>
        /// Các bảng bị xóa (kể cả <c>ke_hoach</c>, <c>muc_ke_hoach</c> được thay bằng bảng mới) chưa có service nào ghi, nên không
        /// chuyển dữ liệu. Môi trường nào lỡ có dòng thì dừng ở đây để người chạy tự quyết, tên ràng buộc nói lý do.
        /// </summary>
        private const string KiemTraKhongMatDuLieu = """
            CREATE TEMPORARY TABLE `_kiem_tra_lo_trinh` (
                `bang` varchar(64),
                CONSTRAINT `CK_bang_sap_xoa_hoac_gia_tri_sap_bo_van_con_du_lieu` CHECK (`bang` IS NULL));
            INSERT INTO `_kiem_tra_lo_trinh` (`bang`)
                (SELECT 'ket_noi_pt' FROM `ket_noi_pt` LIMIT 1)
                UNION ALL (SELECT 'ke_hoach' FROM `ke_hoach` LIMIT 1)
                UNION ALL (SELECT 'muc_ke_hoach' FROM `muc_ke_hoach` LIMIT 1)
                UNION ALL (SELECT 'goi_pt_hoc_vien' FROM `goi_pt_hoc_vien` LIMIT 1)
                UNION ALL (SELECT 'buoi_tap' FROM `buoi_tap` LIMIT 1)
                UNION ALL (SELECT 'bien_dong_so_buoi' FROM `bien_dong_so_buoi` LIMIT 1)
                UNION ALL (SELECT 'thong_bao' FROM `thong_bao` WHERE `loai_thong_bao` = 'ket_noi_pt' LIMIT 1)
                UNION ALL (SELECT 'cai_dat_thong_bao' FROM `cai_dat_thong_bao` WHERE `loai_thong_bao` = 'ket_noi_pt' LIMIT 1)
                UNION ALL (SELECT 'lich_su_chinh_sua' FROM `lich_su_chinh_sua`
                    WHERE `loai_doi_tuong` IN ('ke_hoach', 'muc_ke_hoach', 'buoi_tap', 'goi_pt_hoc_vien') LIMIT 1);
            DROP TEMPORARY TABLE `_kiem_tra_lo_trinh`;
            """;

        private const string TriggerKhongSua =
            "CREATE TRIGGER `trg_bien_dong_so_buoi_khong_sua` BEFORE UPDATE ON `bien_dong_so_buoi` FOR EACH ROW " +
            "SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'bien_dong_so_buoi la so cai bat bien, khong duoc sua'";

        private const string TriggerKhongXoa =
            "CREATE TRIGGER `trg_bien_dong_so_buoi_khong_xoa` BEFORE DELETE ON `bien_dong_so_buoi` FOR EACH ROW " +
            "SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'bien_dong_so_buoi la so cai bat bien, khong duoc xoa'";

        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // MySQL không rollback được lệnh đổi cấu trúc, nên kiểm tra trước khi xóa bất cứ gì.
            migrationBuilder.Sql(KiemTraKhongMatDuLieu);

            migrationBuilder.DropForeignKey(
                name: "FK_chi_so_co_the_ket_noi_pt_ket_noi_pt_id",
                table: "chi_so_co_the");

            migrationBuilder.DropForeignKey(
                name: "FK_nhat_ky_hoat_dong_buoi_tap_buoi_tap_id",
                table: "nhat_ky_hoat_dong");

            migrationBuilder.DropForeignKey(
                name: "FK_nhat_ky_hoat_dong_ket_noi_pt_ket_noi_pt_id",
                table: "nhat_ky_hoat_dong");

            migrationBuilder.DropForeignKey(
                name: "FK_nhat_ky_hoat_dong_muc_ke_hoach_muc_ke_hoach_id",
                table: "nhat_ky_hoat_dong");

            migrationBuilder.DropTable(
                name: "bien_dong_so_buoi");

            migrationBuilder.DropTable(
                name: "buoi_tap");

            migrationBuilder.DropTable(
                name: "goi_pt_hoc_vien");

            migrationBuilder.DropTable(
                name: "muc_ke_hoach");

            migrationBuilder.DropTable(
                name: "ke_hoach");

            migrationBuilder.DropTable(
                name: "ket_noi_pt");

            migrationBuilder.DropCheckConstraint(
                name: "CK_thong_bao_loai_thong_bao",
                table: "thong_bao");

            migrationBuilder.DropCheckConstraint(
                name: "CK_tep_tin_loai_doi_tuong",
                table: "tep_tin");

            migrationBuilder.DropIndex(
                name: "IX_nhat_ky_hoat_dong_buoi_tap_id",
                table: "nhat_ky_hoat_dong");

            migrationBuilder.DropIndex(
                name: "IX_nhat_ky_hoat_dong_ket_noi_pt_id_trang_thai",
                table: "nhat_ky_hoat_dong");

            migrationBuilder.DropIndex(
                name: "IX_nhat_ky_hoat_dong_muc_ke_hoach_id_ngay_hoat_dong",
                table: "nhat_ky_hoat_dong");

            migrationBuilder.DropCheckConstraint(
                name: "CK_lich_su_chinh_sua_loai_doi_tuong",
                table: "lich_su_chinh_sua");

            migrationBuilder.DropCheckConstraint(
                name: "CK_cai_dat_thong_bao_loai_thong_bao",
                table: "cai_dat_thong_bao");

            migrationBuilder.DropColumn(
                name: "buoi_tap_id",
                table: "nhat_ky_hoat_dong");

            migrationBuilder.DropIndex(
                name: "IX_chi_so_co_the_ket_noi_pt_id_ngay_do",
                table: "chi_so_co_the");

            migrationBuilder.DropColumn(
                name: "muc_ke_hoach_id",
                table: "nhat_ky_hoat_dong");

            migrationBuilder.DropColumn(
                name: "ket_noi_pt_id",
                table: "nhat_ky_hoat_dong");

            migrationBuilder.DropColumn(
                name: "ket_noi_pt_id",
                table: "chi_so_co_the");

            migrationBuilder.AddColumn<string>(
                name: "lo_trinh_thanh_vien_id",
                table: "nhat_ky_hoat_dong",
                type: "varchar(36)",
                maxLength: 36,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "lich_nhiem_vu_id",
                table: "nhat_ky_hoat_dong",
                type: "varchar(36)",
                maxLength: 36,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "lo_trinh_thanh_vien_id",
                table: "chi_so_co_the",
                type: "varchar(36)",
                maxLength: 36,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_chi_so_co_the_lo_trinh_thanh_vien_id_ngay_do",
                table: "chi_so_co_the",
                columns: new[] { "lo_trinh_thanh_vien_id", "ngay_do" },
                descending: new[] { false, true });

            migrationBuilder.AddColumn<string>(
                name: "ket_qua",
                table: "nhat_ky_hoat_dong",
                type: "varchar(16)",
                maxLength: 16,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<int>(
                name: "phien_ban",
                table: "nhat_ky_hoat_dong",
                type: "int",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<string>(
                name: "che_do_xem_anh",
                table: "chi_so_co_the",
                type: "varchar(12)",
                maxLength: 12,
                nullable: false,
                defaultValue: "rieng_tu")
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "lich_nhiem_vu_id",
                table: "chi_so_co_the",
                type: "varchar(36)",
                maxLength: 36,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "lo_trinh",
                columns: table => new
                {
                    Id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    pt_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    nguoi_tao_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    loai_lo_trinh = table.Column<string>(type: "varchar(8)", maxLength: 8, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ten_lo_trinh = table.Column<string>(type: "varchar(160)", maxLength: 160, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    mo_ta = table.Column<string>(type: "text", nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    muc_tieu_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    anh_bia_tep_tin_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_bat_dau = table.Column<DateOnly>(type: "date", nullable: false),
                    ngay_ket_thuc = table.Column<DateOnly>(type: "date", nullable: true),
                    phien_ban = table.Column<int>(type: "int", nullable: false),
                    trang_thai = table.Column<string>(type: "varchar(16)", maxLength: 16, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ly_do_dong = table.Column<string>(type: "text", nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    nguoi_dong_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_dong = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    ngay_tao = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    nguoi_tao = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_chinh_sua = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    nguoi_chinh_sua = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_lo_trinh", x => x.Id);
                    table.CheckConstraint("CK_lo_trinh_loai_lo_trinh", "`loai_lo_trinh` IN ('don', 'nhom')");
                    table.CheckConstraint("CK_lo_trinh_ngay", "`ngay_ket_thuc` IS NULL OR `ngay_ket_thuc` >= `ngay_bat_dau`");
                    table.CheckConstraint("CK_lo_trinh_phien_ban", "`phien_ban` >= 1");
                    table.CheckConstraint("CK_lo_trinh_trang_thai", "`trang_thai` IN ('dang_hoat_dong', 'tam_dung', 'hoan_thanh', 'that_bai')");
                    table.ForeignKey(
                        name: "FK_lo_trinh_danh_muc_muc_tieu_id",
                        column: x => x.muc_tieu_id,
                        principalTable: "danh_muc",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_lo_trinh_tai_khoan_nguoi_dong_id",
                        column: x => x.nguoi_dong_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_lo_trinh_tai_khoan_nguoi_tao_id",
                        column: x => x.nguoi_tao_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_lo_trinh_tai_khoan_pt_id",
                        column: x => x.pt_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_lo_trinh_tep_tin_anh_bia_tep_tin_id",
                        column: x => x.anh_bia_tep_tin_id,
                        principalTable: "tep_tin",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "lo_trinh_nhap",
                columns: table => new
                {
                    Id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    nguoi_tao_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    du_lieu = table.Column<string>(type: "json", nullable: false),
                    ngay_tao = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    nguoi_tao = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_chinh_sua = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    nguoi_chinh_sua = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_lo_trinh_nhap", x => x.Id);
                    table.ForeignKey(
                        name: "FK_lo_trinh_nhap_tai_khoan_nguoi_tao_id",
                        column: x => x.nguoi_tao_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "lich_nhiem_vu",
                columns: table => new
                {
                    Id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    lo_trinh_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    loai_nhiem_vu = table.Column<string>(type: "varchar(16)", maxLength: 16, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    tieu_de = table.Column<string>(type: "varchar(160)", maxLength: 160, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    gio_du_kien = table.Column<TimeOnly>(type: "time(6)", nullable: false),
                    cac_thu_trong_tuan = table.Column<string>(type: "json", nullable: false),
                    mui_gio = table.Column<string>(type: "varchar(64)", maxLength: 64, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    chi_tiet = table.Column<string>(type: "json", nullable: false),
                    co_nhac = table.Column<bool>(type: "tinyint(1)", nullable: false),
                    nhac_truoc_phut = table.Column<int>(type: "int", nullable: false),
                    trang_thai = table.Column<string>(type: "varchar(16)", maxLength: 16, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    tuan = table.Column<int>(type: "int", nullable: true),
                    chu_ky_tuan = table.Column<int>(type: "int", nullable: false, defaultValue: 1),
                    hieu_luc_tu = table.Column<DateOnly>(type: "date", nullable: false),
                    hieu_luc_den = table.Column<DateOnly>(type: "date", nullable: true),
                    ngay_tao = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    nguoi_tao = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_chinh_sua = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    nguoi_chinh_sua = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_lich_nhiem_vu", x => x.Id);
                    table.CheckConstraint("CK_lich_nhiem_vu_cac_thu", "JSON_TYPE(`cac_thu_trong_tuan`) = 'ARRAY'");
                    table.CheckConstraint("CK_lich_nhiem_vu_chu_ky", "`chu_ky_tuan` >= 1");
                    table.CheckConstraint("CK_lich_nhiem_vu_loai_nhiem_vu", "`loai_nhiem_vu` IN ('bua_an', 'buoi_tap', 'can_nang', 'anh_co_the')");
                    table.CheckConstraint("CK_lich_nhiem_vu_nhac_truoc", "`nhac_truoc_phut` >= 0");
                    table.CheckConstraint("CK_lich_nhiem_vu_trang_thai", "`trang_thai` IN ('dang_ap_dung', 'tam_dung', 'ngung')");
                    table.CheckConstraint("CK_lich_nhiem_vu_tuan", "`tuan` IS NULL OR `tuan` >= 1");
                    table.ForeignKey(
                        name: "FK_lich_nhiem_vu_lo_trinh_lo_trinh_id",
                        column: x => x.lo_trinh_id,
                        principalTable: "lo_trinh",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "lo_trinh_thanh_vien",
                columns: table => new
                {
                    Id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    lo_trinh_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    hoc_vien_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    trang_thai = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    pham_vi_chia_se = table.Column<string>(type: "json", nullable: false),
                    chi_so_muc_tieu = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    gia_tri_bat_dau = table.Column<decimal>(type: "decimal(6,2)", precision: 6, scale: 2, nullable: true),
                    gia_tri_muc_tieu = table.Column<decimal>(type: "decimal(6,2)", precision: 6, scale: 2, nullable: true),
                    loi_nhan = table.Column<string>(type: "text", nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ly_do_ket_thuc = table.Column<string>(type: "text", nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_moi = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    ngay_phan_hoi = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    ngay_bat_dau = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    ngay_ket_thuc = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    cap_thanh_vien_dang_mo = table.Column<string>(type: "varchar(73)", maxLength: 73, nullable: true, computedColumnSql: "IF(`trang_thai` IN ('cho_chap_nhan', 'tham_gia'), CONCAT(`lo_trinh_id`, '|', `hoc_vien_id`), NULL)", stored: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_tao = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    nguoi_tao = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_chinh_sua = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    nguoi_chinh_sua = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_lo_trinh_thanh_vien", x => x.Id);
                    table.CheckConstraint("CK_lo_trinh_thanh_vien_chi_so_muc_tieu", "`chi_so_muc_tieu` IN ('can_nang', 'ty_le_mo')");
                    table.CheckConstraint("CK_lo_trinh_thanh_vien_pham_vi", "JSON_TYPE(`pham_vi_chia_se`) = 'ARRAY'");
                    table.CheckConstraint("CK_lo_trinh_thanh_vien_trang_thai", "`trang_thai` IN ('cho_chap_nhan', 'tham_gia', 'tu_choi', 'da_huy', 'da_ket_thuc', 'cham_dut')");
                    table.ForeignKey(
                        name: "FK_lo_trinh_thanh_vien_lo_trinh_lo_trinh_id",
                        column: x => x.lo_trinh_id,
                        principalTable: "lo_trinh",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_lo_trinh_thanh_vien_tai_khoan_hoc_vien_id",
                        column: x => x.hoc_vien_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddCheckConstraint(
                name: "CK_thong_bao_loai_thong_bao",
                table: "thong_bao",
                sql: "`loai_thong_bao` IN ('nhac_an', 'nhac_tap', 'tin_nhan', 'danh_gia', 'loi_moi_lo_trinh', 'check_in', 'nhac_can_nang', 'nhac_anh_co_the', 'cap_nhat_lo_trinh')");

            migrationBuilder.AddCheckConstraint(
                name: "CK_tep_tin_loai_doi_tuong",
                table: "tep_tin",
                sql: "`loai_doi_tuong` IN ('bai_viet', 'tin_nhan', 'nhat_ky_hoat_dong', 'ho_so_nguoi_dung', 'lo_trinh', 'lich_nhiem_vu', 'chi_so_co_the', 'lo_trinh_nhap')");

            migrationBuilder.CreateIndex(
                name: "IX_nhat_ky_hoat_dong_lich_nhiem_vu_id_ngay_hoat_dong",
                table: "nhat_ky_hoat_dong",
                columns: new[] { "lich_nhiem_vu_id", "ngay_hoat_dong" });

            migrationBuilder.CreateIndex(
                name: "IX_nhat_ky_hoat_dong_lo_trinh_thanh_vien_id_lich_nhiem_vu_id_ng~",
                table: "nhat_ky_hoat_dong",
                columns: new[] { "lo_trinh_thanh_vien_id", "lich_nhiem_vu_id", "ngay_hoat_dong" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_nhat_ky_hoat_dong_lo_trinh_thanh_vien_id_trang_thai",
                table: "nhat_ky_hoat_dong",
                columns: new[] { "lo_trinh_thanh_vien_id", "trang_thai" });

            migrationBuilder.AddCheckConstraint(
                name: "CK_nhat_ky_hoat_dong_ket_qua",
                table: "nhat_ky_hoat_dong",
                sql: "`ket_qua` IN ('da_an', 'bo_bua', 'da_tap', 'tap_mot_phan', 'nghi_tap')");

            migrationBuilder.AddCheckConstraint(
                name: "CK_nhat_ky_hoat_dong_lan_sua",
                table: "nhat_ky_hoat_dong",
                sql: "`phien_ban` >= 1");

            migrationBuilder.AddCheckConstraint(
                name: "CK_lich_su_chinh_sua_loai_doi_tuong",
                table: "lich_su_chinh_sua",
                sql: "`loai_doi_tuong` IN ('nhat_ky_hoat_dong', 'lo_trinh', 'lich_nhiem_vu', 'bao_cao_vi_pham')");

            migrationBuilder.CreateIndex(
                name: "IX_chi_so_co_the_lich_nhiem_vu_id",
                table: "chi_so_co_the",
                column: "lich_nhiem_vu_id");

            migrationBuilder.AddCheckConstraint(
                name: "CK_chi_so_co_the_che_do_xem_anh",
                table: "chi_so_co_the",
                sql: "`che_do_xem_anh` IN ('rieng_tu', 'cho_pt')");

            migrationBuilder.AddCheckConstraint(
                name: "CK_cai_dat_thong_bao_loai_thong_bao",
                table: "cai_dat_thong_bao",
                sql: "`loai_thong_bao` IN ('nhac_an', 'nhac_tap', 'tin_nhan', 'danh_gia', 'loi_moi_lo_trinh', 'check_in', 'nhac_can_nang', 'nhac_anh_co_the', 'cap_nhat_lo_trinh')");

            migrationBuilder.CreateIndex(
                name: "IX_lich_nhiem_vu_lo_trinh_id_trang_thai",
                table: "lich_nhiem_vu",
                columns: new[] { "lo_trinh_id", "trang_thai" });

            migrationBuilder.CreateIndex(
                name: "IX_lo_trinh_anh_bia_tep_tin_id",
                table: "lo_trinh",
                column: "anh_bia_tep_tin_id");

            migrationBuilder.CreateIndex(
                name: "IX_lo_trinh_muc_tieu_id",
                table: "lo_trinh",
                column: "muc_tieu_id");

            migrationBuilder.CreateIndex(
                name: "IX_lo_trinh_nguoi_dong_id",
                table: "lo_trinh",
                column: "nguoi_dong_id");

            migrationBuilder.CreateIndex(
                name: "IX_lo_trinh_nguoi_tao_id",
                table: "lo_trinh",
                column: "nguoi_tao_id");

            migrationBuilder.CreateIndex(
                name: "IX_lo_trinh_pt_id_trang_thai",
                table: "lo_trinh",
                columns: new[] { "pt_id", "trang_thai" });

            migrationBuilder.CreateIndex(
                name: "IX_lo_trinh_nhap_nguoi_tao_id",
                table: "lo_trinh_nhap",
                column: "nguoi_tao_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_lo_trinh_thanh_vien_cap_thanh_vien_dang_mo",
                table: "lo_trinh_thanh_vien",
                column: "cap_thanh_vien_dang_mo",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_lo_trinh_thanh_vien_hoc_vien_id_trang_thai",
                table: "lo_trinh_thanh_vien",
                columns: new[] { "hoc_vien_id", "trang_thai" });

            migrationBuilder.CreateIndex(
                name: "IX_lo_trinh_thanh_vien_lo_trinh_id_trang_thai",
                table: "lo_trinh_thanh_vien",
                columns: new[] { "lo_trinh_id", "trang_thai" });

            migrationBuilder.AddForeignKey(
                name: "FK_chi_so_co_the_lich_nhiem_vu_lich_nhiem_vu_id",
                table: "chi_so_co_the",
                column: "lich_nhiem_vu_id",
                principalTable: "lich_nhiem_vu",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_chi_so_co_the_lo_trinh_thanh_vien_lo_trinh_thanh_vien_id",
                table: "chi_so_co_the",
                column: "lo_trinh_thanh_vien_id",
                principalTable: "lo_trinh_thanh_vien",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_nhat_ky_hoat_dong_lich_nhiem_vu_lich_nhiem_vu_id",
                table: "nhat_ky_hoat_dong",
                column: "lich_nhiem_vu_id",
                principalTable: "lich_nhiem_vu",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_nhat_ky_hoat_dong_lo_trinh_thanh_vien_lo_trinh_thanh_vien_id",
                table: "nhat_ky_hoat_dong",
                column: "lo_trinh_thanh_vien_id",
                principalTable: "lo_trinh_thanh_vien",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_chi_so_co_the_lich_nhiem_vu_lich_nhiem_vu_id",
                table: "chi_so_co_the");

            migrationBuilder.DropForeignKey(
                name: "FK_chi_so_co_the_lo_trinh_thanh_vien_lo_trinh_thanh_vien_id",
                table: "chi_so_co_the");

            migrationBuilder.DropForeignKey(
                name: "FK_nhat_ky_hoat_dong_lich_nhiem_vu_lich_nhiem_vu_id",
                table: "nhat_ky_hoat_dong");

            migrationBuilder.DropForeignKey(
                name: "FK_nhat_ky_hoat_dong_lo_trinh_thanh_vien_lo_trinh_thanh_vien_id",
                table: "nhat_ky_hoat_dong");

            migrationBuilder.DropTable(
                name: "lich_nhiem_vu");

            migrationBuilder.DropTable(
                name: "lo_trinh_nhap");

            migrationBuilder.DropTable(
                name: "lo_trinh_thanh_vien");

            migrationBuilder.DropTable(
                name: "lo_trinh");

            migrationBuilder.DropCheckConstraint(
                name: "CK_thong_bao_loai_thong_bao",
                table: "thong_bao");

            migrationBuilder.DropCheckConstraint(
                name: "CK_tep_tin_loai_doi_tuong",
                table: "tep_tin");

            migrationBuilder.DropIndex(
                name: "IX_nhat_ky_hoat_dong_lich_nhiem_vu_id_ngay_hoat_dong",
                table: "nhat_ky_hoat_dong");

            migrationBuilder.DropIndex(
                name: "IX_nhat_ky_hoat_dong_lo_trinh_thanh_vien_id_lich_nhiem_vu_id_ng~",
                table: "nhat_ky_hoat_dong");

            migrationBuilder.DropIndex(
                name: "IX_nhat_ky_hoat_dong_lo_trinh_thanh_vien_id_trang_thai",
                table: "nhat_ky_hoat_dong");

            migrationBuilder.DropCheckConstraint(
                name: "CK_nhat_ky_hoat_dong_ket_qua",
                table: "nhat_ky_hoat_dong");

            migrationBuilder.DropCheckConstraint(
                name: "CK_nhat_ky_hoat_dong_lan_sua",
                table: "nhat_ky_hoat_dong");

            migrationBuilder.DropCheckConstraint(
                name: "CK_lich_su_chinh_sua_loai_doi_tuong",
                table: "lich_su_chinh_sua");

            migrationBuilder.DropIndex(
                name: "IX_chi_so_co_the_lich_nhiem_vu_id",
                table: "chi_so_co_the");

            migrationBuilder.DropCheckConstraint(
                name: "CK_chi_so_co_the_che_do_xem_anh",
                table: "chi_so_co_the");

            migrationBuilder.DropCheckConstraint(
                name: "CK_cai_dat_thong_bao_loai_thong_bao",
                table: "cai_dat_thong_bao");

            migrationBuilder.DropColumn(
                name: "ket_qua",
                table: "nhat_ky_hoat_dong");

            migrationBuilder.DropColumn(
                name: "phien_ban",
                table: "nhat_ky_hoat_dong");

            migrationBuilder.DropColumn(
                name: "che_do_xem_anh",
                table: "chi_so_co_the");

            migrationBuilder.DropColumn(
                name: "lich_nhiem_vu_id",
                table: "chi_so_co_the");

            migrationBuilder.DropIndex(
                name: "IX_chi_so_co_the_lo_trinh_thanh_vien_id_ngay_do",
                table: "chi_so_co_the");

            migrationBuilder.DropColumn(
                name: "lo_trinh_thanh_vien_id",
                table: "nhat_ky_hoat_dong");

            migrationBuilder.DropColumn(
                name: "lich_nhiem_vu_id",
                table: "nhat_ky_hoat_dong");

            migrationBuilder.DropColumn(
                name: "lo_trinh_thanh_vien_id",
                table: "chi_so_co_the");

            migrationBuilder.AddColumn<string>(
                name: "muc_ke_hoach_id",
                table: "nhat_ky_hoat_dong",
                type: "varchar(36)",
                maxLength: 36,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "ket_noi_pt_id",
                table: "nhat_ky_hoat_dong",
                type: "varchar(36)",
                maxLength: 36,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "ket_noi_pt_id",
                table: "chi_so_co_the",
                type: "varchar(36)",
                maxLength: 36,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_chi_so_co_the_ket_noi_pt_id_ngay_do",
                table: "chi_so_co_the",
                columns: new[] { "ket_noi_pt_id", "ngay_do" },
                descending: new[] { false, true });

            migrationBuilder.AddColumn<string>(
                name: "buoi_tap_id",
                table: "nhat_ky_hoat_dong",
                type: "varchar(36)",
                maxLength: 36,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "ket_noi_pt",
                columns: table => new
                {
                    Id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    cap_dang_mo = table.Column<string>(type: "varchar(73)", maxLength: 73, nullable: true, computedColumnSql: "IF(`trang_thai` IN ('cho_phan_hoi', 'dang_hoat_dong'), CONCAT(`pt_id`, '|', `hoc_vien_id`), NULL)", stored: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    hoc_vien_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    loi_nhan = table.Column<string>(type: "text", nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ly_do_ket_thuc = table.Column<string>(type: "text", nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_chap_nhan = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    ngay_de_nghi = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    ngay_ket_thuc = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    nguoi_khoi_tao_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    pham_vi_phu_trach = table.Column<string>(type: "json", nullable: false),
                    pt_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    trang_thai = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ket_noi_pt", x => x.Id);
                    table.CheckConstraint("CK_ket_noi_pt_khac_tai_khoan", "`pt_id` <> `hoc_vien_id`");
                    table.CheckConstraint("CK_ket_noi_pt_pham_vi", "JSON_TYPE(`pham_vi_phu_trach`) = 'ARRAY'");
                    table.CheckConstraint("CK_ket_noi_pt_trang_thai", "`trang_thai` IN ('cho_phan_hoi', 'dang_hoat_dong', 'tu_choi', 'da_huy', 'da_ket_thuc')");
                    table.ForeignKey(
                        name: "FK_ket_noi_pt_tai_khoan_hoc_vien_id",
                        column: x => x.hoc_vien_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ket_noi_pt_tai_khoan_nguoi_khoi_tao_id",
                        column: x => x.nguoi_khoi_tao_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ket_noi_pt_tai_khoan_pt_id",
                        column: x => x.pt_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "goi_pt_hoc_vien",
                columns: table => new
                {
                    Id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    gia_thoa_thuan = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: true),
                    ket_noi_pt_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_bat_dau = table.Column<DateOnly>(type: "date", nullable: false),
                    ngay_chinh_sua = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    ngay_het_han = table.Column<DateOnly>(type: "date", nullable: true),
                    ngay_tao = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    nguoi_chinh_sua = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    nguoi_tao = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    nguoi_tao_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    so_buoi_mua = table.Column<int>(type: "int", nullable: false),
                    ten_goi = table.Column<string>(type: "varchar(160)", maxLength: 160, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    trang_thai = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_goi_pt_hoc_vien", x => x.Id);
                    table.CheckConstraint("CK_goi_pt_hoc_vien_gia", "`gia_thoa_thuan` IS NULL OR `gia_thoa_thuan` >= 0");
                    table.CheckConstraint("CK_goi_pt_hoc_vien_ngay", "`ngay_het_han` IS NULL OR `ngay_het_han` >= `ngay_bat_dau`");
                    table.CheckConstraint("CK_goi_pt_hoc_vien_so_buoi_mua", "`so_buoi_mua` > 0");
                    table.CheckConstraint("CK_goi_pt_hoc_vien_trang_thai", "`trang_thai` IN ('cho_kich_hoat', 'dang_su_dung', 'tam_dung', 'hoan_tat', 'huy')");
                    table.ForeignKey(
                        name: "FK_goi_pt_hoc_vien_ket_noi_pt_ket_noi_pt_id",
                        column: x => x.ket_noi_pt_id,
                        principalTable: "ket_noi_pt",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_goi_pt_hoc_vien_tai_khoan_nguoi_tao_id",
                        column: x => x.nguoi_tao_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "ke_hoach",
                columns: table => new
                {
                    Id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ket_noi_pt_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    loai_ke_hoach = table.Column<string>(type: "varchar(16)", maxLength: 16, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    mo_ta = table.Column<string>(type: "text", nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_bat_dau = table.Column<DateOnly>(type: "date", nullable: false),
                    ngay_chinh_sua = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    ngay_ket_thuc = table.Column<DateOnly>(type: "date", nullable: true),
                    ngay_tao = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    nguoi_chinh_sua = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    nguoi_tao = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    nguoi_tao_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    phien_ban = table.Column<int>(type: "int", nullable: false),
                    ten_ke_hoach = table.Column<string>(type: "varchar(160)", maxLength: 160, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    trang_thai = table.Column<string>(type: "varchar(16)", maxLength: 16, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ke_hoach", x => x.Id);
                    table.CheckConstraint("CK_ke_hoach_loai_ke_hoach", "`loai_ke_hoach` IN ('dinh_duong', 'tap_luyen')");
                    table.CheckConstraint("CK_ke_hoach_ngay", "`ngay_ket_thuc` IS NULL OR `ngay_ket_thuc` >= `ngay_bat_dau`");
                    table.CheckConstraint("CK_ke_hoach_phien_ban", "`phien_ban` >= 1");
                    table.CheckConstraint("CK_ke_hoach_trang_thai", "`trang_thai` IN ('nhap', 'dang_ap_dung', 'tam_dung', 'ket_thuc')");
                    table.ForeignKey(
                        name: "FK_ke_hoach_ket_noi_pt_ket_noi_pt_id",
                        column: x => x.ket_noi_pt_id,
                        principalTable: "ket_noi_pt",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ke_hoach_tai_khoan_nguoi_tao_id",
                        column: x => x.nguoi_tao_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "muc_ke_hoach",
                columns: table => new
                {
                    Id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    cac_thu_trong_tuan = table.Column<string>(type: "json", nullable: false),
                    chi_tiet = table.Column<string>(type: "json", nullable: false),
                    co_nhac = table.Column<bool>(type: "tinyint(1)", nullable: false),
                    gio_du_kien = table.Column<TimeOnly>(type: "time(6)", nullable: false),
                    ke_hoach_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    loai_muc = table.Column<string>(type: "varchar(16)", maxLength: 16, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    mui_gio = table.Column<string>(type: "varchar(64)", maxLength: 64, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_chinh_sua = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    ngay_tao = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    nguoi_chinh_sua = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    nguoi_tao = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    nhac_truoc_phut = table.Column<int>(type: "int", nullable: false),
                    tieu_de = table.Column<string>(type: "varchar(160)", maxLength: 160, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    trang_thai = table.Column<string>(type: "varchar(16)", maxLength: 16, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_muc_ke_hoach", x => x.Id);
                    table.CheckConstraint("CK_muc_ke_hoach_cac_thu", "JSON_TYPE(`cac_thu_trong_tuan`) = 'ARRAY'");
                    table.CheckConstraint("CK_muc_ke_hoach_loai_muc", "`loai_muc` IN ('bua_an', 'buoi_tap')");
                    table.CheckConstraint("CK_muc_ke_hoach_nhac_truoc", "`nhac_truoc_phut` >= 0");
                    table.CheckConstraint("CK_muc_ke_hoach_trang_thai", "`trang_thai` IN ('dang_ap_dung', 'tam_dung', 'ngung')");
                    table.ForeignKey(
                        name: "FK_muc_ke_hoach_ke_hoach_ke_hoach_id",
                        column: x => x.ke_hoach_id,
                        principalTable: "ke_hoach",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "buoi_tap",
                columns: table => new
                {
                    Id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    bat_dau_du_kien = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    bat_dau_thuc_te = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    goi_pt_hoc_vien_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    hoc_vien_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ket_noi_pt_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ket_thuc_thuc_te = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    loai_buoi = table.Column<string>(type: "varchar(16)", maxLength: 16, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    muc_ke_hoach_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_chinh_sua = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    ngay_khieu_nai = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    ngay_tao = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    ngay_xac_nhan = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    ngay_xu_ly_khieu_nai = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    nguoi_chinh_sua = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    nguoi_tao = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    nguoi_xac_nhan_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    nguoi_xu_ly_khieu_nai_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    noi_dung_khieu_nai = table.Column<string>(type: "text", nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    pt_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    trang_thai = table.Column<string>(type: "varchar(24)", maxLength: 24, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    trang_thai_khieu_nai = table.Column<string>(type: "varchar(24)", maxLength: 24, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_buoi_tap", x => x.Id);
                    table.CheckConstraint("CK_buoi_tap_loai_buoi", "`loai_buoi` IN ('pt_truc_tiep', 'tu_tap')");
                    table.CheckConstraint("CK_buoi_tap_trang_thai", "`trang_thai` IN ('da_len_lich', 'da_hoan_thanh', 'da_xac_nhan', 'dang_khieu_nai', 'da_huy')");
                    table.CheckConstraint("CK_buoi_tap_trang_thai_khieu_nai", "`trang_thai_khieu_nai` IN ('cho_xu_ly', 'chap_nhan', 'tu_choi')");
                    table.CheckConstraint("CK_buoi_tap_tu_tap_khong_goi", "`loai_buoi` <> 'tu_tap' OR `goi_pt_hoc_vien_id` IS NULL");
                    table.ForeignKey(
                        name: "FK_buoi_tap_goi_pt_hoc_vien_goi_pt_hoc_vien_id",
                        column: x => x.goi_pt_hoc_vien_id,
                        principalTable: "goi_pt_hoc_vien",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_buoi_tap_ket_noi_pt_ket_noi_pt_id",
                        column: x => x.ket_noi_pt_id,
                        principalTable: "ket_noi_pt",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_buoi_tap_muc_ke_hoach_muc_ke_hoach_id",
                        column: x => x.muc_ke_hoach_id,
                        principalTable: "muc_ke_hoach",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_buoi_tap_tai_khoan_hoc_vien_id",
                        column: x => x.hoc_vien_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_buoi_tap_tai_khoan_nguoi_xac_nhan_id",
                        column: x => x.nguoi_xac_nhan_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_buoi_tap_tai_khoan_nguoi_xu_ly_khieu_nai_id",
                        column: x => x.nguoi_xu_ly_khieu_nai_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_buoi_tap_tai_khoan_pt_id",
                        column: x => x.pt_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "bien_dong_so_buoi",
                columns: table => new
                {
                    Id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    buoi_tap_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    goi_pt_hoc_vien_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    hoan_buoi_hieu_luc = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: true, computedColumnSql: "IF(`loai_bien_dong` = 'hoan_buoi', `buoi_tap_id`, NULL)", stored: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    loai_bien_dong = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ly_do = table.Column<string>(type: "text", nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ma_chong_trung = table.Column<string>(type: "varchar(120)", maxLength: 120, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_tao = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    nguoi_tao_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    so_buoi_thay_doi = table.Column<int>(type: "int", nullable: false),
                    tru_buoi_hieu_luc = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: true, computedColumnSql: "IF(`loai_bien_dong` = 'tru_buoi', `buoi_tap_id`, NULL)", stored: false)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_bien_dong_so_buoi", x => x.Id);
                    table.CheckConstraint("CK_bien_dong_so_buoi_dau", "(`loai_bien_dong` = 'cap_buoi' AND `so_buoi_thay_doi` > 0) OR (`loai_bien_dong` = 'tru_buoi' AND `so_buoi_thay_doi` < 0) OR (`loai_bien_dong` = 'hoan_buoi' AND `so_buoi_thay_doi` > 0) OR (`loai_bien_dong` = 'dieu_chinh' AND `so_buoi_thay_doi` <> 0)");
                    table.CheckConstraint("CK_bien_dong_so_buoi_loai_bien_dong", "`loai_bien_dong` IN ('cap_buoi', 'tru_buoi', 'hoan_buoi', 'dieu_chinh')");
                    table.ForeignKey(
                        name: "FK_bien_dong_so_buoi_buoi_tap_buoi_tap_id",
                        column: x => x.buoi_tap_id,
                        principalTable: "buoi_tap",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_bien_dong_so_buoi_goi_pt_hoc_vien_goi_pt_hoc_vien_id",
                        column: x => x.goi_pt_hoc_vien_id,
                        principalTable: "goi_pt_hoc_vien",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_bien_dong_so_buoi_tai_khoan_nguoi_tao_id",
                        column: x => x.nguoi_tao_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddCheckConstraint(
                name: "CK_thong_bao_loai_thong_bao",
                table: "thong_bao",
                sql: "`loai_thong_bao` IN ('nhac_an', 'nhac_tap', 'tin_nhan', 'danh_gia', 'ket_noi_pt')");

            migrationBuilder.AddCheckConstraint(
                name: "CK_tep_tin_loai_doi_tuong",
                table: "tep_tin",
                sql: "`loai_doi_tuong` IN ('bai_viet', 'tin_nhan', 'nhat_ky_hoat_dong', 'ho_so_nguoi_dung')");

            migrationBuilder.CreateIndex(
                name: "IX_nhat_ky_hoat_dong_buoi_tap_id",
                table: "nhat_ky_hoat_dong",
                column: "buoi_tap_id");

            migrationBuilder.CreateIndex(
                name: "IX_nhat_ky_hoat_dong_ket_noi_pt_id_trang_thai",
                table: "nhat_ky_hoat_dong",
                columns: new[] { "ket_noi_pt_id", "trang_thai" });

            migrationBuilder.CreateIndex(
                name: "IX_nhat_ky_hoat_dong_muc_ke_hoach_id_ngay_hoat_dong",
                table: "nhat_ky_hoat_dong",
                columns: new[] { "muc_ke_hoach_id", "ngay_hoat_dong" });

            migrationBuilder.AddCheckConstraint(
                name: "CK_lich_su_chinh_sua_loai_doi_tuong",
                table: "lich_su_chinh_sua",
                sql: "`loai_doi_tuong` IN ('nhat_ky_hoat_dong', 'ke_hoach', 'muc_ke_hoach', 'buoi_tap', 'goi_pt_hoc_vien', 'bao_cao_vi_pham')");

            migrationBuilder.AddCheckConstraint(
                name: "CK_cai_dat_thong_bao_loai_thong_bao",
                table: "cai_dat_thong_bao",
                sql: "`loai_thong_bao` IN ('nhac_an', 'nhac_tap', 'tin_nhan', 'danh_gia', 'ket_noi_pt')");

            migrationBuilder.CreateIndex(
                name: "IX_bien_dong_so_buoi_buoi_tap_id",
                table: "bien_dong_so_buoi",
                column: "buoi_tap_id");

            migrationBuilder.CreateIndex(
                name: "IX_bien_dong_so_buoi_goi_pt_hoc_vien_id",
                table: "bien_dong_so_buoi",
                column: "goi_pt_hoc_vien_id");

            migrationBuilder.CreateIndex(
                name: "IX_bien_dong_so_buoi_hoan_buoi_hieu_luc",
                table: "bien_dong_so_buoi",
                column: "hoan_buoi_hieu_luc",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_bien_dong_so_buoi_ma_chong_trung",
                table: "bien_dong_so_buoi",
                column: "ma_chong_trung",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_bien_dong_so_buoi_nguoi_tao_id",
                table: "bien_dong_so_buoi",
                column: "nguoi_tao_id");

            migrationBuilder.CreateIndex(
                name: "IX_bien_dong_so_buoi_tru_buoi_hieu_luc",
                table: "bien_dong_so_buoi",
                column: "tru_buoi_hieu_luc",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_buoi_tap_goi_pt_hoc_vien_id_trang_thai",
                table: "buoi_tap",
                columns: new[] { "goi_pt_hoc_vien_id", "trang_thai" });

            migrationBuilder.CreateIndex(
                name: "IX_buoi_tap_hoc_vien_id_bat_dau_du_kien",
                table: "buoi_tap",
                columns: new[] { "hoc_vien_id", "bat_dau_du_kien" },
                descending: new[] { false, true });

            migrationBuilder.CreateIndex(
                name: "IX_buoi_tap_ket_noi_pt_id",
                table: "buoi_tap",
                column: "ket_noi_pt_id");

            migrationBuilder.CreateIndex(
                name: "IX_buoi_tap_muc_ke_hoach_id",
                table: "buoi_tap",
                column: "muc_ke_hoach_id");

            migrationBuilder.CreateIndex(
                name: "IX_buoi_tap_nguoi_xac_nhan_id",
                table: "buoi_tap",
                column: "nguoi_xac_nhan_id");

            migrationBuilder.CreateIndex(
                name: "IX_buoi_tap_nguoi_xu_ly_khieu_nai_id",
                table: "buoi_tap",
                column: "nguoi_xu_ly_khieu_nai_id");

            migrationBuilder.CreateIndex(
                name: "IX_buoi_tap_pt_id_trang_thai",
                table: "buoi_tap",
                columns: new[] { "pt_id", "trang_thai" });

            migrationBuilder.CreateIndex(
                name: "IX_goi_pt_hoc_vien_ket_noi_pt_id_trang_thai",
                table: "goi_pt_hoc_vien",
                columns: new[] { "ket_noi_pt_id", "trang_thai" });

            migrationBuilder.CreateIndex(
                name: "IX_goi_pt_hoc_vien_nguoi_tao_id",
                table: "goi_pt_hoc_vien",
                column: "nguoi_tao_id");

            migrationBuilder.CreateIndex(
                name: "IX_ke_hoach_ket_noi_pt_id_loai_ke_hoach_trang_thai",
                table: "ke_hoach",
                columns: new[] { "ket_noi_pt_id", "loai_ke_hoach", "trang_thai" });

            migrationBuilder.CreateIndex(
                name: "IX_ke_hoach_nguoi_tao_id",
                table: "ke_hoach",
                column: "nguoi_tao_id");

            migrationBuilder.CreateIndex(
                name: "IX_ket_noi_pt_cap_dang_mo",
                table: "ket_noi_pt",
                column: "cap_dang_mo",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ket_noi_pt_hoc_vien_id_trang_thai",
                table: "ket_noi_pt",
                columns: new[] { "hoc_vien_id", "trang_thai" });

            migrationBuilder.CreateIndex(
                name: "IX_ket_noi_pt_nguoi_khoi_tao_id",
                table: "ket_noi_pt",
                column: "nguoi_khoi_tao_id");

            migrationBuilder.CreateIndex(
                name: "IX_ket_noi_pt_pt_id_trang_thai",
                table: "ket_noi_pt",
                columns: new[] { "pt_id", "trang_thai" });

            migrationBuilder.CreateIndex(
                name: "IX_muc_ke_hoach_ke_hoach_id_trang_thai",
                table: "muc_ke_hoach",
                columns: new[] { "ke_hoach_id", "trang_thai" });

            migrationBuilder.AddForeignKey(
                name: "FK_chi_so_co_the_ket_noi_pt_ket_noi_pt_id",
                table: "chi_so_co_the",
                column: "ket_noi_pt_id",
                principalTable: "ket_noi_pt",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_nhat_ky_hoat_dong_buoi_tap_buoi_tap_id",
                table: "nhat_ky_hoat_dong",
                column: "buoi_tap_id",
                principalTable: "buoi_tap",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_nhat_ky_hoat_dong_ket_noi_pt_ket_noi_pt_id",
                table: "nhat_ky_hoat_dong",
                column: "ket_noi_pt_id",
                principalTable: "ket_noi_pt",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_nhat_ky_hoat_dong_muc_ke_hoach_muc_ke_hoach_id",
                table: "nhat_ky_hoat_dong",
                column: "muc_ke_hoach_id",
                principalTable: "muc_ke_hoach",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            // EF không sinh trigger: dựng lại hai trigger của sổ cái như migration AddBizTables.
            migrationBuilder.Sql(TriggerKhongSua);

            migrationBuilder.Sql(TriggerKhongXoa);
        }
    }
}
