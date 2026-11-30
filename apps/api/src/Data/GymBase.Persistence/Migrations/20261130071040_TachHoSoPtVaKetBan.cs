using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GymBase.Persistence.Migrations
{
    /// <summary>
    /// Phần A của database/diagrams/12-thay-doi-schema.md: tách <c>ho_so_pt</c>, thêm <c>chung_chi_pt</c>, <c>ket_ban</c> và
    /// tin nhắn chờ. Phần chuyển dữ liệu và thứ tự lệnh được sửa tay.
    /// </summary>
    public partial class TachHoSoPtVaKetBan : Migration
    {
        /// <summary>
        /// Dừng migration khi hồ sơ cũ có mã không nằm trong <c>danh_muc</c>, thay vì âm thầm để NULL. Dòng nào được chèn vào bảng
        /// tạm đều vi phạm <c>CHECK</c>, nên lỗi mang tên ràng buộc. Sửa dữ liệu rồi chạy lại.
        /// </summary>
        private const string KiemTraMaDanhMuc = """
            CREATE TEMPORARY TABLE `_kiem_tra_ho_so` (
                `ma` text,
                CONSTRAINT `CK_ho_so_co_ma_khong_nam_trong_danh_muc` CHECK (`ma` IS NULL));
            INSERT INTO `_kiem_tra_ho_so` (`ma`)
                SELECT h.`muc_tieu_tap_luyen` FROM `ho_so_nguoi_dung` h
                WHERE NULLIF(TRIM(h.`muc_tieu_tap_luyen`), '') IS NOT NULL AND NOT EXISTS (
                    SELECT 1 FROM `danh_muc` d WHERE d.`ma_dinh_danh` = 'muc_tieu_tap_luyen' AND d.`ma` = TRIM(h.`muc_tieu_tap_luyen`))
                UNION ALL
                SELECT h.`trinh_do_tap` FROM `ho_so_nguoi_dung` h
                WHERE NULLIF(TRIM(h.`trinh_do_tap`), '') IS NOT NULL AND NOT EXISTS (
                    SELECT 1 FROM `danh_muc` d WHERE d.`ma_dinh_danh` = 'trinh_do_tap' AND d.`ma` = TRIM(h.`trinh_do_tap`))
                UNION ALL
                SELECT h.`khu_vuc_hoat_dong` FROM `ho_so_nguoi_dung` h
                WHERE NULLIF(TRIM(h.`khu_vuc_hoat_dong`), '') IS NOT NULL AND NOT EXISTS (
                    SELECT 1 FROM `danh_muc` d WHERE d.`ma_dinh_danh` = 'khu_vuc' AND d.`ma` = TRIM(h.`khu_vuc_hoat_dong`));
            DROP TEMPORARY TABLE `_kiem_tra_ho_so`;
            """;

        /// <summary>Mã chữ thành ID danh mục, phần PT sang <c>ho_so_pt</c>, tệp chứng chỉ đang gắn thành dòng <c>chung_chi_pt</c>.</summary>
        private const string ChuyenDuLieuSangMoi = """
            UPDATE `ho_so_nguoi_dung` h
            JOIN `danh_muc` d ON d.`ma_dinh_danh` = 'muc_tieu_tap_luyen' AND d.`ma` = TRIM(h.`muc_tieu_tap_luyen`)
            SET h.`muc_tieu_tap_luyen_id` = d.`Id`;
            UPDATE `ho_so_nguoi_dung` h
            JOIN `danh_muc` d ON d.`ma_dinh_danh` = 'trinh_do_tap' AND d.`ma` = TRIM(h.`trinh_do_tap`)
            SET h.`trinh_do_tap_id` = d.`Id`;
            UPDATE `ho_so_nguoi_dung` h
            JOIN `danh_muc` d ON d.`ma_dinh_danh` = 'khu_vuc' AND d.`ma` = TRIM(h.`khu_vuc_hoat_dong`)
            SET h.`khu_vuc_hoat_dong_id` = d.`Id`;

            INSERT INTO `ho_so_pt` (`ho_so_id`, `chuyen_mon`, `so_nam_kinh_nghiem`, `trang_thai_xac_minh`, `ngay_xac_minh`,
                `nguoi_xac_minh_id`, `ly_do_tu_choi`, `ngay_tao`, `nguoi_tao`, `ngay_chinh_sua`, `nguoi_chinh_sua`)
            SELECT h.`tai_khoan_id`, h.`chuyen_mon`, h.`so_nam_kinh_nghiem`, h.`trang_thai_xac_minh`, h.`ngay_xac_minh`,
                h.`nguoi_xac_minh_id`, h.`ly_do_tu_choi`, h.`ngay_tao`, h.`nguoi_tao`, h.`ngay_chinh_sua`, h.`nguoi_chinh_sua`
            FROM `ho_so_nguoi_dung` h
            WHERE h.`loai_nguoi_dung` IN ('pt', 'ca_hai')
                OR h.`chuyen_mon` IS NOT NULL
                OR h.`so_nam_kinh_nghiem` IS NOT NULL
                OR h.`trang_thai_xac_minh` <> 'chua_xac_minh'
                OR h.`nguoi_xac_minh_id` IS NOT NULL;

            INSERT INTO `chung_chi_pt` (`Id`, `ho_so_id`, `ten`, `tep_tin_id`, `thu_tu`, `ngay_tao`)
            SELECT UUID(), t.`doi_tuong_id`, LEFT(COALESCE(NULLIF(TRIM(t.`ten_tep_goc`), ''), 'chung-chi.pdf'), 160), t.`Id`,
                ROW_NUMBER() OVER (PARTITION BY t.`doi_tuong_id` ORDER BY t.`ngay_tao`) - 1, UTC_TIMESTAMP(6)
            FROM `tep_tin` t
            JOIN `ho_so_pt` p ON p.`ho_so_id` = t.`doi_tuong_id`
            WHERE t.`loai_doi_tuong` = 'ho_so_nguoi_dung' AND t.`muc_dich` = 'chung_chi_pt' AND t.`trang_thai` = 'da_lien_ket';
            """;

        /// <summary>Chiều ngược: ID về mã, phần PT về lại bảng hồ sơ. Dữ liệu của cột và bảng mới thì mất.</summary>
        private const string ChuyenDuLieuVeCu = """
            UPDATE `ho_so_nguoi_dung` h JOIN `danh_muc` d ON d.`Id` = h.`muc_tieu_tap_luyen_id` SET h.`muc_tieu_tap_luyen` = d.`ma`;
            UPDATE `ho_so_nguoi_dung` h JOIN `danh_muc` d ON d.`Id` = h.`trinh_do_tap_id` SET h.`trinh_do_tap` = d.`ma`;
            UPDATE `ho_so_nguoi_dung` h JOIN `danh_muc` d ON d.`Id` = h.`khu_vuc_hoat_dong_id` SET h.`khu_vuc_hoat_dong` = d.`ma`;

            UPDATE `ho_so_nguoi_dung` h JOIN `ho_so_pt` p ON p.`ho_so_id` = h.`tai_khoan_id`
            SET h.`chuyen_mon` = p.`chuyen_mon`, h.`so_nam_kinh_nghiem` = p.`so_nam_kinh_nghiem`,
                h.`trang_thai_xac_minh` = p.`trang_thai_xac_minh`, h.`ngay_xac_minh` = p.`ngay_xac_minh`,
                h.`nguoi_xac_minh_id` = p.`nguoi_xac_minh_id`, h.`ly_do_tu_choi` = p.`ly_do_tu_choi`;
            """;

        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // MySQL không rollback được lệnh đổi cấu trúc, nên kiểm tra dữ liệu cũ trước khi đổi bất cứ gì.
            migrationBuilder.Sql(KiemTraMaDanhMuc);

            migrationBuilder.AddColumn<string>(
                name: "anh_bia_tep_tin_id",
                table: "ho_so_nguoi_dung",
                type: "varchar(36)",
                maxLength: 36,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "che_do_hien_thi",
                table: "ho_so_nguoi_dung",
                type: "varchar(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "cong_khai")
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<bool>(
                name: "cho_phep_ket_ban",
                table: "ho_so_nguoi_dung",
                type: "tinyint(1)",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "cho_phep_theo_doi",
                table: "ho_so_nguoi_dung",
                type: "tinyint(1)",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "cong_khai_chi_so",
                table: "ho_so_nguoi_dung",
                type: "tinyint(1)",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "khu_vuc_hoat_dong_id",
                table: "ho_so_nguoi_dung",
                type: "varchar(36)",
                maxLength: 36,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "muc_tieu_tap_luyen_id",
                table: "ho_so_nguoi_dung",
                type: "varchar(36)",
                maxLength: 36,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "ten_nguoi_dung",
                table: "ho_so_nguoi_dung",
                type: "varchar(30)",
                maxLength: 30,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<DateTime>(
                name: "ngay_chap_nhan",
                table: "cuoc_tro_chuyen",
                type: "datetime(6)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "nguoi_khoi_tao_id",
                table: "cuoc_tro_chuyen",
                type: "varchar(36)",
                maxLength: 36,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "trang_thai_hoi_thoai",
                table: "cuoc_tro_chuyen",
                type: "varchar(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "da_chap_nhan")
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "trinh_do_tap_id",
                table: "ho_so_nguoi_dung",
                type: "varchar(36)",
                maxLength: 36,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "lien_ket",
                table: "ho_so_nguoi_dung",
                type: "json",
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "ho_so_pt",
                columns: table => new
                {
                    ho_so_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    chuyen_mon = table.Column<string>(type: "json", nullable: true),
                    so_nam_kinh_nghiem = table.Column<short>(type: "smallint", nullable: true),
                    hinh_thuc_huan_luyen = table.Column<string>(type: "varchar(12)", maxLength: 12, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    trang_thai_xac_minh = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_xac_minh = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    nguoi_xac_minh_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ly_do_tu_choi = table.Column<string>(type: "text", nullable: true)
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
                    table.PrimaryKey("PK_ho_so_pt", x => x.ho_so_id);
                    table.CheckConstraint("CK_ho_so_pt_hinh_thuc_huan_luyen", "`hinh_thuc_huan_luyen` IN ('online', 'offline', 'ca_hai')");
                    table.CheckConstraint("CK_ho_so_pt_kinh_nghiem", "`so_nam_kinh_nghiem` IS NULL OR `so_nam_kinh_nghiem` >= 0");
                    table.CheckConstraint("CK_ho_so_pt_trang_thai_xac_minh", "`trang_thai_xac_minh` IN ('chua_xac_minh', 'dang_xem_xet', 'da_xac_minh', 'tu_choi')");
                    table.ForeignKey(
                        name: "FK_ho_so_pt_ho_so_nguoi_dung_ho_so_id",
                        column: x => x.ho_so_id,
                        principalTable: "ho_so_nguoi_dung",
                        principalColumn: "tai_khoan_id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ho_so_pt_tai_khoan_nguoi_xac_minh_id",
                        column: x => x.nguoi_xac_minh_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "ket_ban",
                columns: table => new
                {
                    Id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    nguoi_gui_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    nguoi_nhan_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    trang_thai = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_gui = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    ngay_phan_hoi = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    ngay_huy_ket_ban = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    cap_dang_mo = table.Column<string>(type: "varchar(73)", maxLength: 73, nullable: true, computedColumnSql: "IF(`trang_thai` IN ('cho_phan_hoi', 'da_chap_nhan'), CONCAT(LEAST(`nguoi_gui_id`, `nguoi_nhan_id`), '|', GREATEST(`nguoi_gui_id`, `nguoi_nhan_id`)), NULL)", stored: false)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ket_ban", x => x.Id);
                    table.CheckConstraint("CK_ket_ban_khac_tai_khoan", "`nguoi_gui_id` <> `nguoi_nhan_id`");
                    table.CheckConstraint("CK_ket_ban_trang_thai", "`trang_thai` IN ('cho_phan_hoi', 'da_chap_nhan', 'tu_choi', 'da_huy', 'da_huy_ket_ban')");
                    table.ForeignKey(
                        name: "FK_ket_ban_tai_khoan_nguoi_gui_id",
                        column: x => x.nguoi_gui_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ket_ban_tai_khoan_nguoi_nhan_id",
                        column: x => x.nguoi_nhan_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "chung_chi_pt",
                columns: table => new
                {
                    Id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ho_so_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ten = table.Column<string>(type: "varchar(160)", maxLength: 160, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    don_vi_cap = table.Column<string>(type: "varchar(160)", maxLength: 160, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    nam_cap = table.Column<short>(type: "smallint", nullable: true),
                    tep_tin_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    thu_tu = table.Column<int>(type: "int", nullable: false),
                    ngay_tao = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    nguoi_tao = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_chinh_sua = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    nguoi_chinh_sua = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_chung_chi_pt", x => x.Id);
                    table.ForeignKey(
                        name: "FK_chung_chi_pt_ho_so_pt_ho_so_id",
                        column: x => x.ho_so_id,
                        principalTable: "ho_so_pt",
                        principalColumn: "ho_so_id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_chung_chi_pt_tep_tin_tep_tin_id",
                        column: x => x.tep_tin_id,
                        principalTable: "tep_tin",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_ho_so_nguoi_dung_anh_bia_tep_tin_id",
                table: "ho_so_nguoi_dung",
                column: "anh_bia_tep_tin_id");

            migrationBuilder.CreateIndex(
                name: "IX_ho_so_nguoi_dung_khu_vuc_hoat_dong_id",
                table: "ho_so_nguoi_dung",
                column: "khu_vuc_hoat_dong_id");

            migrationBuilder.CreateIndex(
                name: "IX_ho_so_nguoi_dung_loai_nguoi_dung_khu_vuc_hoat_dong_id",
                table: "ho_so_nguoi_dung",
                columns: new[] { "loai_nguoi_dung", "khu_vuc_hoat_dong_id" });

            migrationBuilder.CreateIndex(
                name: "IX_ho_so_nguoi_dung_muc_tieu_tap_luyen_id",
                table: "ho_so_nguoi_dung",
                column: "muc_tieu_tap_luyen_id");

            migrationBuilder.CreateIndex(
                name: "IX_ho_so_nguoi_dung_ten_nguoi_dung",
                table: "ho_so_nguoi_dung",
                column: "ten_nguoi_dung",
                unique: true);

            migrationBuilder.AddCheckConstraint(
                name: "CK_ho_so_nguoi_dung_che_do_hien_thi",
                table: "ho_so_nguoi_dung",
                sql: "`che_do_hien_thi` IN ('cong_khai', 'nguoi_theo_doi', 'rieng_tu')");

            migrationBuilder.CreateIndex(
                name: "IX_cuoc_tro_chuyen_nguoi_khoi_tao_id",
                table: "cuoc_tro_chuyen",
                column: "nguoi_khoi_tao_id");

            migrationBuilder.AddCheckConstraint(
                name: "CK_cuoc_tro_chuyen_trang_thai_hoi_thoai",
                table: "cuoc_tro_chuyen",
                sql: "`trang_thai_hoi_thoai` IN ('dang_cho', 'da_chap_nhan', 'tu_choi')");

            migrationBuilder.CreateIndex(
                name: "IX_chung_chi_pt_ho_so_id_thu_tu",
                table: "chung_chi_pt",
                columns: new[] { "ho_so_id", "thu_tu" });

            migrationBuilder.CreateIndex(
                name: "IX_chung_chi_pt_tep_tin_id",
                table: "chung_chi_pt",
                column: "tep_tin_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ho_so_pt_nguoi_xac_minh_id",
                table: "ho_so_pt",
                column: "nguoi_xac_minh_id");

            migrationBuilder.CreateIndex(
                name: "IX_ho_so_pt_trang_thai_xac_minh",
                table: "ho_so_pt",
                column: "trang_thai_xac_minh");

            migrationBuilder.CreateIndex(
                name: "IX_ket_ban_cap_dang_mo",
                table: "ket_ban",
                column: "cap_dang_mo",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ket_ban_nguoi_gui_id_trang_thai",
                table: "ket_ban",
                columns: new[] { "nguoi_gui_id", "trang_thai" });

            migrationBuilder.CreateIndex(
                name: "IX_ket_ban_nguoi_nhan_id_trang_thai",
                table: "ket_ban",
                columns: new[] { "nguoi_nhan_id", "trang_thai" });

            migrationBuilder.AddForeignKey(
                name: "FK_cuoc_tro_chuyen_tai_khoan_nguoi_khoi_tao_id",
                table: "cuoc_tro_chuyen",
                column: "nguoi_khoi_tao_id",
                principalTable: "tai_khoan",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_ho_so_nguoi_dung_danh_muc_khu_vuc_hoat_dong_id",
                table: "ho_so_nguoi_dung",
                column: "khu_vuc_hoat_dong_id",
                principalTable: "danh_muc",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_ho_so_nguoi_dung_danh_muc_muc_tieu_tap_luyen_id",
                table: "ho_so_nguoi_dung",
                column: "muc_tieu_tap_luyen_id",
                principalTable: "danh_muc",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_ho_so_nguoi_dung_tep_tin_anh_bia_tep_tin_id",
                table: "ho_so_nguoi_dung",
                column: "anh_bia_tep_tin_id",
                principalTable: "tep_tin",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.CreateIndex(
                name: "IX_ho_so_nguoi_dung_trinh_do_tap_id",
                table: "ho_so_nguoi_dung",
                column: "trinh_do_tap_id");

            migrationBuilder.AddForeignKey(
                name: "FK_ho_so_nguoi_dung_danh_muc_trinh_do_tap_id",
                table: "ho_so_nguoi_dung",
                column: "trinh_do_tap_id",
                principalTable: "danh_muc",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            // Chuyển dữ liệu sang chỗ mới rồi mới xóa cột cũ.
            migrationBuilder.Sql(ChuyenDuLieuSangMoi);

            migrationBuilder.DropForeignKey(
                name: "FK_ho_so_nguoi_dung_tai_khoan_nguoi_xac_minh_id",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropIndex(
                name: "IX_ho_so_nguoi_dung_loai_nguoi_dung_trang_thai_xac_minh",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropCheckConstraint(
                name: "CK_ho_so_nguoi_dung_ban_kinh",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropCheckConstraint(
                name: "CK_ho_so_nguoi_dung_kinh_do",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropCheckConstraint(
                name: "CK_ho_so_nguoi_dung_kinh_nghiem",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropCheckConstraint(
                name: "CK_ho_so_nguoi_dung_trang_thai_xac_minh",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropCheckConstraint(
                name: "CK_ho_so_nguoi_dung_vi_do",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropColumn(
                name: "ban_kinh_phuc_vu_km",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropColumn(
                name: "khu_vuc_hoat_dong",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropColumn(
                name: "kinh_do",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropColumn(
                name: "ly_do_tu_choi",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropColumn(
                name: "muc_tieu_tap_luyen",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropColumn(
                name: "ngay_xac_minh",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropColumn(
                name: "so_nam_kinh_nghiem",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropColumn(
                name: "trang_thai_xac_minh",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropColumn(
                name: "trinh_do_tap",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropColumn(
                name: "vi_do",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropIndex(
                name: "IX_ho_so_nguoi_dung_nguoi_xac_minh_id",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropColumn(
                name: "nguoi_xac_minh_id",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropColumn(
                name: "chuyen_mon",
                table: "ho_so_nguoi_dung");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<short>(
                name: "ban_kinh_phuc_vu_km",
                table: "ho_so_nguoi_dung",
                type: "smallint",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "khu_vuc_hoat_dong",
                table: "ho_so_nguoi_dung",
                type: "varchar(255)",
                maxLength: 255,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<decimal>(
                name: "kinh_do",
                table: "ho_so_nguoi_dung",
                type: "decimal(9,6)",
                precision: 9,
                scale: 6,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ly_do_tu_choi",
                table: "ho_so_nguoi_dung",
                type: "text",
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "muc_tieu_tap_luyen",
                table: "ho_so_nguoi_dung",
                type: "text",
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<DateTime>(
                name: "ngay_xac_minh",
                table: "ho_so_nguoi_dung",
                type: "datetime(6)",
                nullable: true);

            migrationBuilder.AddColumn<short>(
                name: "so_nam_kinh_nghiem",
                table: "ho_so_nguoi_dung",
                type: "smallint",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "trang_thai_xac_minh",
                table: "ho_so_nguoi_dung",
                type: "varchar(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "chua_xac_minh")
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "trinh_do_tap",
                table: "ho_so_nguoi_dung",
                type: "varchar(50)",
                maxLength: 50,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<decimal>(
                name: "vi_do",
                table: "ho_so_nguoi_dung",
                type: "decimal(9,6)",
                precision: 9,
                scale: 6,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "nguoi_xac_minh_id",
                table: "ho_so_nguoi_dung",
                type: "varchar(36)",
                maxLength: 36,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "chuyen_mon",
                table: "ho_so_nguoi_dung",
                type: "json",
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.Sql(ChuyenDuLieuVeCu);

            migrationBuilder.DropForeignKey(
                name: "FK_cuoc_tro_chuyen_tai_khoan_nguoi_khoi_tao_id",
                table: "cuoc_tro_chuyen");

            migrationBuilder.DropForeignKey(
                name: "FK_ho_so_nguoi_dung_danh_muc_khu_vuc_hoat_dong_id",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropForeignKey(
                name: "FK_ho_so_nguoi_dung_danh_muc_muc_tieu_tap_luyen_id",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropForeignKey(
                name: "FK_ho_so_nguoi_dung_danh_muc_trinh_do_tap_id",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropForeignKey(
                name: "FK_ho_so_nguoi_dung_tep_tin_anh_bia_tep_tin_id",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropTable(
                name: "chung_chi_pt");

            migrationBuilder.DropTable(
                name: "ket_ban");

            migrationBuilder.DropTable(
                name: "ho_so_pt");

            migrationBuilder.DropIndex(
                name: "IX_ho_so_nguoi_dung_anh_bia_tep_tin_id",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropIndex(
                name: "IX_ho_so_nguoi_dung_khu_vuc_hoat_dong_id",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropIndex(
                name: "IX_ho_so_nguoi_dung_loai_nguoi_dung_khu_vuc_hoat_dong_id",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropIndex(
                name: "IX_ho_so_nguoi_dung_muc_tieu_tap_luyen_id",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropIndex(
                name: "IX_ho_so_nguoi_dung_ten_nguoi_dung",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropCheckConstraint(
                name: "CK_ho_so_nguoi_dung_che_do_hien_thi",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropIndex(
                name: "IX_cuoc_tro_chuyen_nguoi_khoi_tao_id",
                table: "cuoc_tro_chuyen");

            migrationBuilder.DropCheckConstraint(
                name: "CK_cuoc_tro_chuyen_trang_thai_hoi_thoai",
                table: "cuoc_tro_chuyen");

            migrationBuilder.DropColumn(
                name: "anh_bia_tep_tin_id",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropColumn(
                name: "che_do_hien_thi",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropColumn(
                name: "cho_phep_ket_ban",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropColumn(
                name: "cho_phep_theo_doi",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropColumn(
                name: "cong_khai_chi_so",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropColumn(
                name: "khu_vuc_hoat_dong_id",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropColumn(
                name: "muc_tieu_tap_luyen_id",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropColumn(
                name: "ten_nguoi_dung",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropColumn(
                name: "ngay_chap_nhan",
                table: "cuoc_tro_chuyen");

            migrationBuilder.DropColumn(
                name: "nguoi_khoi_tao_id",
                table: "cuoc_tro_chuyen");

            migrationBuilder.DropColumn(
                name: "trang_thai_hoi_thoai",
                table: "cuoc_tro_chuyen");

            migrationBuilder.DropIndex(
                name: "IX_ho_so_nguoi_dung_trinh_do_tap_id",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropColumn(
                name: "trinh_do_tap_id",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropColumn(
                name: "lien_ket",
                table: "ho_so_nguoi_dung");

            migrationBuilder.CreateIndex(
                name: "IX_ho_so_nguoi_dung_nguoi_xac_minh_id",
                table: "ho_so_nguoi_dung",
                column: "nguoi_xac_minh_id");

            migrationBuilder.CreateIndex(
                name: "IX_ho_so_nguoi_dung_loai_nguoi_dung_trang_thai_xac_minh",
                table: "ho_so_nguoi_dung",
                columns: new[] { "loai_nguoi_dung", "trang_thai_xac_minh" });

            migrationBuilder.AddCheckConstraint(
                name: "CK_ho_so_nguoi_dung_ban_kinh",
                table: "ho_so_nguoi_dung",
                sql: "`ban_kinh_phuc_vu_km` IS NULL OR `ban_kinh_phuc_vu_km` > 0");

            migrationBuilder.AddCheckConstraint(
                name: "CK_ho_so_nguoi_dung_kinh_do",
                table: "ho_so_nguoi_dung",
                sql: "`kinh_do` IS NULL OR `kinh_do` BETWEEN -180 AND 180");

            migrationBuilder.AddCheckConstraint(
                name: "CK_ho_so_nguoi_dung_kinh_nghiem",
                table: "ho_so_nguoi_dung",
                sql: "`so_nam_kinh_nghiem` IS NULL OR `so_nam_kinh_nghiem` >= 0");

            migrationBuilder.AddCheckConstraint(
                name: "CK_ho_so_nguoi_dung_trang_thai_xac_minh",
                table: "ho_so_nguoi_dung",
                sql: "`trang_thai_xac_minh` IN ('chua_xac_minh', 'dang_xem_xet', 'da_xac_minh', 'tu_choi')");

            migrationBuilder.AddCheckConstraint(
                name: "CK_ho_so_nguoi_dung_vi_do",
                table: "ho_so_nguoi_dung",
                sql: "`vi_do` IS NULL OR `vi_do` BETWEEN -90 AND 90");

            migrationBuilder.AddForeignKey(
                name: "FK_ho_so_nguoi_dung_tai_khoan_nguoi_xac_minh_id",
                table: "ho_so_nguoi_dung",
                column: "nguoi_xac_minh_id",
                principalTable: "tai_khoan",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }
    }
}
