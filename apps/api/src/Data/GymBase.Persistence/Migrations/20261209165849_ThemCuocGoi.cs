using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GymBase.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ThemCuocGoi : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_tin_nhan_loai_tin_nhan",
                table: "tin_nhan");

            migrationBuilder.AddColumn<string>(
                name: "cuoc_goi_id",
                table: "tin_nhan",
                type: "varchar(36)",
                maxLength: 36,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "cuoc_goi",
                columns: table => new
                {
                    Id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    cuoc_tro_chuyen_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    nguoi_goi_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ma_client = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    loai = table.Column<string>(type: "varchar(8)", maxLength: 8, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    trang_thai = table.Column<string>(type: "varchar(12)", maxLength: 12, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ket_qua = table.Column<string>(type: "varchar(12)", maxLength: 12, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_tao = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    ngay_het_han = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    ngay_bat_dau = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    ngay_ket_thuc = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    cuoc_tro_chuyen_song = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: true, computedColumnSql: "IF(`trang_thai` <> 'ket_thuc', `cuoc_tro_chuyen_id`, NULL)", stored: false)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_cuoc_goi", x => x.Id);
                    table.CheckConstraint("CK_cuoc_goi_ket_qua", "`ket_qua` IN ('hoan_thanh', 'nho', 'tu_choi', 'huy', 'ban', 'loi')");
                    table.CheckConstraint("CK_cuoc_goi_loai", "`loai` IN ('thoai', 'video')");
                    table.CheckConstraint("CK_cuoc_goi_trang_thai", "`trang_thai` IN ('do_chuong', 'dang_goi', 'ket_thuc')");
                    table.ForeignKey(
                        name: "FK_cuoc_goi_cuoc_tro_chuyen_cuoc_tro_chuyen_id",
                        column: x => x.cuoc_tro_chuyen_id,
                        principalTable: "cuoc_tro_chuyen",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_cuoc_goi_tai_khoan_nguoi_goi_id",
                        column: x => x.nguoi_goi_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "cuoc_goi_thanh_vien",
                columns: table => new
                {
                    cuoc_goi_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    tai_khoan_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    trang_thai = table.Column<string>(type: "varchar(16)", maxLength: 16, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    thiet_bi_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_vao = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    ngay_roi = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    mat_ket_noi_luc = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    tai_khoan_dang_noi = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: true, computedColumnSql: "IF(`trang_thai` = 'da_vao', `tai_khoan_id`, NULL)", stored: false)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_cuoc_goi_thanh_vien", x => new { x.cuoc_goi_id, x.tai_khoan_id });
                    table.CheckConstraint("CK_cuoc_goi_thanh_vien_trang_thai", "`trang_thai` IN ('dang_do_chuong', 'da_vao', 'tu_choi', 'da_roi', 'nho')");
                    table.ForeignKey(
                        name: "FK_cuoc_goi_thanh_vien_cuoc_goi_cuoc_goi_id",
                        column: x => x.cuoc_goi_id,
                        principalTable: "cuoc_goi",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_cuoc_goi_thanh_vien_tai_khoan_tai_khoan_id",
                        column: x => x.tai_khoan_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_tin_nhan_cuoc_goi_id",
                table: "tin_nhan",
                column: "cuoc_goi_id",
                unique: true);

            migrationBuilder.AddCheckConstraint(
                name: "CK_tin_nhan_loai_tin_nhan",
                table: "tin_nhan",
                sql: "`loai_tin_nhan` IN ('van_ban', 'tep_tin', 'hon_hop', 'cuoc_goi')");

            migrationBuilder.CreateIndex(
                name: "IX_cuoc_goi_cuoc_tro_chuyen_id",
                table: "cuoc_goi",
                column: "cuoc_tro_chuyen_id");

            migrationBuilder.CreateIndex(
                name: "IX_cuoc_goi_cuoc_tro_chuyen_song",
                table: "cuoc_goi",
                column: "cuoc_tro_chuyen_song",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_cuoc_goi_nguoi_goi_id_ma_client",
                table: "cuoc_goi",
                columns: new[] { "nguoi_goi_id", "ma_client" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_cuoc_goi_nguoi_goi_id_ngay_tao",
                table: "cuoc_goi",
                columns: new[] { "nguoi_goi_id", "ngay_tao" });

            migrationBuilder.CreateIndex(
                name: "IX_cuoc_goi_trang_thai_ngay_het_han",
                table: "cuoc_goi",
                columns: new[] { "trang_thai", "ngay_het_han" });

            migrationBuilder.CreateIndex(
                name: "IX_cuoc_goi_thanh_vien_tai_khoan_dang_noi",
                table: "cuoc_goi_thanh_vien",
                column: "tai_khoan_dang_noi",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_cuoc_goi_thanh_vien_tai_khoan_id_trang_thai",
                table: "cuoc_goi_thanh_vien",
                columns: new[] { "tai_khoan_id", "trang_thai" });

            migrationBuilder.AddForeignKey(
                name: "FK_tin_nhan_cuoc_goi_cuoc_goi_id",
                table: "tin_nhan",
                column: "cuoc_goi_id",
                principalTable: "cuoc_goi",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_tin_nhan_cuoc_goi_cuoc_goi_id",
                table: "tin_nhan");

            migrationBuilder.DropTable(
                name: "cuoc_goi_thanh_vien");

            migrationBuilder.DropTable(
                name: "cuoc_goi");

            migrationBuilder.DropIndex(
                name: "IX_tin_nhan_cuoc_goi_id",
                table: "tin_nhan");

            migrationBuilder.DropCheckConstraint(
                name: "CK_tin_nhan_loai_tin_nhan",
                table: "tin_nhan");

            migrationBuilder.DropColumn(
                name: "cuoc_goi_id",
                table: "tin_nhan");

            migrationBuilder.AddCheckConstraint(
                name: "CK_tin_nhan_loai_tin_nhan",
                table: "tin_nhan",
                sql: "`loai_tin_nhan` IN ('van_ban', 'tep_tin', 'hon_hop')");
        }
    }
}
