using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GymBase.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ThemKiemDuyetAnhVideo : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            //migrationBuilder.DropCheckConstraint(
            //    name: "CK_tep_tin_trang_thai",
            //    table: "tep_tin");

            //migrationBuilder.DropCheckConstraint(
            //    name: "CK_lich_su_chinh_sua_hanh_dong",
            //    table: "lich_su_chinh_sua");

            //migrationBuilder.DropCheckConstraint(
            //    name: "CK_lich_su_chinh_sua_loai_doi_tuong",
            //    table: "lich_su_chinh_sua");

            migrationBuilder.CreateIndex(
                name: "IX_bao_cao_vi_pham_nguoi_bao_cao_id_loai_doi_tuong_doi_tuong_id",
                table: "bao_cao_vi_pham",
                columns: new[] { "nguoi_bao_cao_id", "loai_doi_tuong", "doi_tuong_id" });

            migrationBuilder.DropIndex(
                name: "IX_bao_cao_vi_pham_nguoi_bao_cao_id",
                table: "bao_cao_vi_pham");

            migrationBuilder.DropIndex(
                name: "IX_bao_cao_vi_pham_trang_thai_ngay_tao",
                table: "bao_cao_vi_pham");

            migrationBuilder.DropCheckConstraint(
                name: "CK_bao_cao_vi_pham_loai_doi_tuong",
                table: "bao_cao_vi_pham");

            migrationBuilder.DropCheckConstraint(
                name: "CK_bai_viet_trang_thai",
                table: "bai_viet");

            migrationBuilder.AddColumn<int>(
                name: "chieu_cao",
                table: "tep_tin",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "chieu_rong",
                table: "tep_tin",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ma_ly_do_kiem_duyet",
                table: "tep_tin",
                type: "varchar(64)",
                maxLength: 64,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<DateTime>(
                name: "ngay_duyet",
                table: "tep_tin",
                type: "datetime(6)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "object_version_hash",
                table: "tep_tin",
                type: "varchar(128)",
                maxLength: 128,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<double>(
                name: "thoi_luong_giay",
                table: "tep_tin",
                type: "double",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "trang_thai_kiem_duyet",
                table: "tep_tin",
                type: "varchar(24)",
                maxLength: 24,
                nullable: false,
                defaultValue: "khong_can")
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<DateTime>(
                name: "ngay_dong_y_dieu_khoan",
                table: "tai_khoan",
                type: "datetime(6)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "anh_dai_dien_cho_duyet_tep_tin_id",
                table: "ho_so_nguoi_dung",
                type: "varchar(36)",
                maxLength: 36,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "ghi_chu_xu_ly",
                table: "bao_cao_vi_pham",
                type: "text",
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<bool>(
                name: "muc_do_nghiem_trong",
                table: "bao_cao_vi_pham",
                type: "tinyint(1)",
                nullable: false,
                defaultValue: false);

            migrationBuilder.CreateTable(
                name: "ket_qua_kiem_duyet",
                columns: table => new
                {
                    Id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    tep_tin_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    model_version = table.Column<string>(type: "varchar(64)", maxLength: 64, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    policy_version = table.Column<string>(type: "varchar(32)", maxLength: 32, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    diem_toi_da = table.Column<double>(type: "double", nullable: false),
                    ma_ly_do = table.Column<string>(type: "varchar(64)", maxLength: 64, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    moc_thoi_gian_gan_co = table.Column<string>(type: "json", nullable: true),
                    quyet_dinh = table.Column<string>(type: "varchar(24)", maxLength: 24, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    nguoi_duyet_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ghi_chu = table.Column<string>(type: "text", nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_duyet = table.Column<DateTime>(type: "datetime(6)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ket_qua_kiem_duyet", x => x.Id);
                    table.CheckConstraint("CK_ket_qua_kiem_duyet_diem", "`diem_toi_da` >= 0 AND `diem_toi_da` <= 1");
                    table.CheckConstraint("CK_ket_qua_kiem_duyet_quyet_dinh", "`quyet_dinh` IN ('da_duyet', 'can_xem_xet', 'tu_choi', 'bi_go', 'khoi_phuc')");
                    table.ForeignKey(
                        name: "FK_ket_qua_kiem_duyet_tai_khoan_nguoi_duyet_id",
                        column: x => x.nguoi_duyet_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ket_qua_kiem_duyet_tep_tin_tep_tin_id",
                        column: x => x.tep_tin_id,
                        principalTable: "tep_tin",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "khieu_nai_kiem_duyet",
                columns: table => new
                {
                    Id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    tep_tin_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    nguoi_khieu_nai_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ly_do = table.Column<string>(type: "text", nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    trang_thai = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false, defaultValue: "moi")
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    nguoi_xu_ly_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ghi_chu_xu_ly = table.Column<string>(type: "text", nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_tao = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    ngay_xu_ly = table.Column<DateTime>(type: "datetime(6)", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_khieu_nai_kiem_duyet", x => x.Id);
                    table.CheckConstraint("CK_khieu_nai_kiem_duyet_trang_thai", "`trang_thai` IN ('moi', 'dang_xem_xet', 'chap_nhan', 'tu_choi')");
                    table.ForeignKey(
                        name: "FK_khieu_nai_kiem_duyet_tai_khoan_nguoi_khieu_nai_id",
                        column: x => x.nguoi_khieu_nai_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_khieu_nai_kiem_duyet_tai_khoan_nguoi_xu_ly_id",
                        column: x => x.nguoi_xu_ly_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_khieu_nai_kiem_duyet_tep_tin_tep_tin_id",
                        column: x => x.tep_tin_id,
                        principalTable: "tep_tin",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "kiem_duyet_job",
                columns: table => new
                {
                    Id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    tep_tin_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    object_version_hash = table.Column<string>(type: "varchar(128)", maxLength: 128, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    policy_version = table.Column<string>(type: "varchar(32)", maxLength: 32, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    trang_thai = table.Column<string>(type: "varchar(16)", maxLength: 16, nullable: false, defaultValue: "cho")
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    so_lan_thu = table.Column<int>(type: "int", nullable: false),
                    thoi_diem_chay_tiep = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    lease_until = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    lock_token = table.Column<string>(type: "varchar(64)", maxLength: 64, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    loi_cuoi = table.Column<string>(type: "text", nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_tao = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    ngay_cap_nhat = table.Column<DateTime>(type: "datetime(6)", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_kiem_duyet_job", x => x.Id);
                    table.CheckConstraint("CK_kiem_duyet_job_so_lan_thu", "`so_lan_thu` >= 0");
                    table.CheckConstraint("CK_kiem_duyet_job_trang_thai", "`trang_thai` IN ('cho', 'dang_chay', 'xong', 'loi')");
                    table.ForeignKey(
                        name: "FK_kiem_duyet_job_tep_tin_tep_tin_id",
                        column: x => x.tep_tin_id,
                        principalTable: "tep_tin",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_tep_tin_trang_thai_kiem_duyet_ngay_tao",
                table: "tep_tin",
                columns: new[] { "trang_thai_kiem_duyet", "ngay_tao" });

            migrationBuilder.AddCheckConstraint(
                name: "CK_tep_tin_trang_thai",
                table: "tep_tin",
                sql: "`trang_thai` IN ('cho_tai_len', 'da_tai_len', 'da_lien_ket', 'loi', 'da_xoa', 'bi_go')");

            migrationBuilder.AddCheckConstraint(
                name: "CK_tep_tin_trang_thai_kiem_duyet",
                table: "tep_tin",
                sql: "`trang_thai_kiem_duyet` IN ('khong_can', 'cho_kiem_duyet', 'dang_kiem_duyet', 'da_duyet', 'can_xem_xet', 'tu_choi', 'bi_go')");

            migrationBuilder.AddCheckConstraint(
                name: "CK_lich_su_chinh_sua_hanh_dong",
                table: "lich_su_chinh_sua",
                sql: "`hanh_dong` IN ('tao', 'cap_nhat', 'danh_gia', 'xac_nhan', 'xu_ly_khieu_nai', 'xu_ly_bao_cao', 'kiem_duyet', 'xem_tep_rieng_tu', 'huy', 'ket_thuc')");

            migrationBuilder.AddCheckConstraint(
                name: "CK_lich_su_chinh_sua_loai_doi_tuong",
                table: "lich_su_chinh_sua",
                sql: "`loai_doi_tuong` IN ('nhat_ky_hoat_dong', 'lo_trinh', 'lich_nhiem_vu', 'bao_cao_vi_pham', 'tep_tin', 'khieu_nai_kiem_duyet')");

            migrationBuilder.CreateIndex(
                name: "IX_ho_so_nguoi_dung_anh_dai_dien_cho_duyet_tep_tin_id",
                table: "ho_so_nguoi_dung",
                column: "anh_dai_dien_cho_duyet_tep_tin_id");


            migrationBuilder.CreateIndex(
                name: "IX_bao_cao_vi_pham_trang_thai_muc_do_nghiem_trong_ngay_tao",
                table: "bao_cao_vi_pham",
                columns: new[] { "trang_thai", "muc_do_nghiem_trong", "ngay_tao" });

            migrationBuilder.AddCheckConstraint(
                name: "CK_bao_cao_vi_pham_loai_doi_tuong",
                table: "bao_cao_vi_pham",
                sql: "`loai_doi_tuong` IN ('bai_viet', 'tuong_tac_bai_viet', 'tai_khoan', 'tin_nhan', 'tep_tin')");

            migrationBuilder.AddCheckConstraint(
                name: "CK_bai_viet_trang_thai",
                table: "bai_viet",
                sql: "`trang_thai` IN ('nhap', 'cho_kiem_duyet', 'da_dang', 'an', 'go_bo')");

            migrationBuilder.CreateIndex(
                name: "IX_ket_qua_kiem_duyet_nguoi_duyet_id",
                table: "ket_qua_kiem_duyet",
                column: "nguoi_duyet_id");

            migrationBuilder.CreateIndex(
                name: "IX_ket_qua_kiem_duyet_quyet_dinh_diem_toi_da",
                table: "ket_qua_kiem_duyet",
                columns: new[] { "quyet_dinh", "diem_toi_da" },
                descending: new[] { false, true });

            migrationBuilder.CreateIndex(
                name: "IX_ket_qua_kiem_duyet_tep_tin_id_ngay_duyet",
                table: "ket_qua_kiem_duyet",
                columns: new[] { "tep_tin_id", "ngay_duyet" },
                descending: new[] { false, true });

            migrationBuilder.CreateIndex(
                name: "IX_khieu_nai_kiem_duyet_nguoi_khieu_nai_id",
                table: "khieu_nai_kiem_duyet",
                column: "nguoi_khieu_nai_id");

            migrationBuilder.CreateIndex(
                name: "IX_khieu_nai_kiem_duyet_nguoi_xu_ly_id",
                table: "khieu_nai_kiem_duyet",
                column: "nguoi_xu_ly_id");

            migrationBuilder.CreateIndex(
                name: "IX_khieu_nai_kiem_duyet_tep_tin_id_nguoi_khieu_nai_id",
                table: "khieu_nai_kiem_duyet",
                columns: new[] { "tep_tin_id", "nguoi_khieu_nai_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_khieu_nai_kiem_duyet_trang_thai_ngay_tao",
                table: "khieu_nai_kiem_duyet",
                columns: new[] { "trang_thai", "ngay_tao" });

            migrationBuilder.CreateIndex(
                name: "IX_kiem_duyet_job_tep_tin_id_object_version_hash_policy_version",
                table: "kiem_duyet_job",
                columns: new[] { "tep_tin_id", "object_version_hash", "policy_version" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_kiem_duyet_job_trang_thai_lease_until",
                table: "kiem_duyet_job",
                columns: new[] { "trang_thai", "lease_until" });

            migrationBuilder.CreateIndex(
                name: "IX_kiem_duyet_job_trang_thai_thoi_diem_chay_tiep_ngay_tao",
                table: "kiem_duyet_job",
                columns: new[] { "trang_thai", "thoi_diem_chay_tiep", "ngay_tao" });

            migrationBuilder.AddForeignKey(
                name: "FK_ho_so_nguoi_dung_tep_tin_anh_dai_dien_cho_duyet_tep_tin_id",
                table: "ho_so_nguoi_dung",
                column: "anh_dai_dien_cho_duyet_tep_tin_id",
                principalTable: "tep_tin",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_ho_so_nguoi_dung_tep_tin_anh_dai_dien_cho_duyet_tep_tin_id",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropTable(
                name: "ket_qua_kiem_duyet");

            migrationBuilder.DropTable(
                name: "khieu_nai_kiem_duyet");

            migrationBuilder.DropTable(
                name: "kiem_duyet_job");

            migrationBuilder.DropIndex(
                name: "IX_tep_tin_trang_thai_kiem_duyet_ngay_tao",
                table: "tep_tin");

            migrationBuilder.DropCheckConstraint(
                name: "CK_tep_tin_trang_thai",
                table: "tep_tin");

            migrationBuilder.DropCheckConstraint(
                name: "CK_tep_tin_trang_thai_kiem_duyet",
                table: "tep_tin");

            migrationBuilder.DropCheckConstraint(
                name: "CK_lich_su_chinh_sua_hanh_dong",
                table: "lich_su_chinh_sua");

            migrationBuilder.DropCheckConstraint(
                name: "CK_lich_su_chinh_sua_loai_doi_tuong",
                table: "lich_su_chinh_sua");

            migrationBuilder.DropIndex(
                name: "IX_ho_so_nguoi_dung_anh_dai_dien_cho_duyet_tep_tin_id",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropIndex(
                name: "IX_bao_cao_vi_pham_nguoi_bao_cao_id_loai_doi_tuong_doi_tuong_id",
                table: "bao_cao_vi_pham");

            migrationBuilder.DropIndex(
                name: "IX_bao_cao_vi_pham_trang_thai_muc_do_nghiem_trong_ngay_tao",
                table: "bao_cao_vi_pham");

            migrationBuilder.DropCheckConstraint(
                name: "CK_bao_cao_vi_pham_loai_doi_tuong",
                table: "bao_cao_vi_pham");

            migrationBuilder.DropCheckConstraint(
                name: "CK_bai_viet_trang_thai",
                table: "bai_viet");

            migrationBuilder.DropColumn(
                name: "chieu_cao",
                table: "tep_tin");

            migrationBuilder.DropColumn(
                name: "chieu_rong",
                table: "tep_tin");

            migrationBuilder.DropColumn(
                name: "ma_ly_do_kiem_duyet",
                table: "tep_tin");

            migrationBuilder.DropColumn(
                name: "ngay_duyet",
                table: "tep_tin");

            migrationBuilder.DropColumn(
                name: "object_version_hash",
                table: "tep_tin");

            migrationBuilder.DropColumn(
                name: "thoi_luong_giay",
                table: "tep_tin");

            migrationBuilder.DropColumn(
                name: "trang_thai_kiem_duyet",
                table: "tep_tin");

            migrationBuilder.DropColumn(
                name: "ngay_dong_y_dieu_khoan",
                table: "tai_khoan");

            migrationBuilder.DropColumn(
                name: "anh_dai_dien_cho_duyet_tep_tin_id",
                table: "ho_so_nguoi_dung");

            migrationBuilder.DropColumn(
                name: "ghi_chu_xu_ly",
                table: "bao_cao_vi_pham");

            migrationBuilder.DropColumn(
                name: "muc_do_nghiem_trong",
                table: "bao_cao_vi_pham");

            migrationBuilder.AddCheckConstraint(
                name: "CK_tep_tin_trang_thai",
                table: "tep_tin",
                sql: "`trang_thai` IN ('cho_tai_len', 'da_tai_len', 'da_lien_ket', 'loi', 'da_xoa')");

            migrationBuilder.AddCheckConstraint(
                name: "CK_lich_su_chinh_sua_hanh_dong",
                table: "lich_su_chinh_sua",
                sql: "`hanh_dong` IN ('tao', 'cap_nhat', 'danh_gia', 'xac_nhan', 'xu_ly_khieu_nai', 'xu_ly_bao_cao', 'huy', 'ket_thuc')");

            migrationBuilder.AddCheckConstraint(
                name: "CK_lich_su_chinh_sua_loai_doi_tuong",
                table: "lich_su_chinh_sua",
                sql: "`loai_doi_tuong` IN ('nhat_ky_hoat_dong', 'lo_trinh', 'lich_nhiem_vu', 'bao_cao_vi_pham')");

            migrationBuilder.CreateIndex(
                name: "IX_bao_cao_vi_pham_nguoi_bao_cao_id",
                table: "bao_cao_vi_pham",
                column: "nguoi_bao_cao_id");

            migrationBuilder.CreateIndex(
                name: "IX_bao_cao_vi_pham_trang_thai_ngay_tao",
                table: "bao_cao_vi_pham",
                columns: new[] { "trang_thai", "ngay_tao" });

            migrationBuilder.AddCheckConstraint(
                name: "CK_bao_cao_vi_pham_loai_doi_tuong",
                table: "bao_cao_vi_pham",
                sql: "`loai_doi_tuong` IN ('bai_viet', 'tuong_tac_bai_viet', 'tai_khoan', 'tin_nhan')");

            migrationBuilder.AddCheckConstraint(
                name: "CK_bai_viet_trang_thai",
                table: "bai_viet",
                sql: "`trang_thai` IN ('nhap', 'da_dang', 'an', 'go_bo')");
        }
    }
}
