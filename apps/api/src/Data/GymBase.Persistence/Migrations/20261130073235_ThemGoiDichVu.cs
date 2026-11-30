using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GymBase.Persistence.Migrations
{
    /// <summary>
    /// Gói và hạn mức. Gói <c>free</c> nằm trong migration vì code tìm gói theo mã nên môi trường nào cũng phải có; ba hạn mức
    /// để NULL (không giới hạn). Tài khoản chưa có dòng <c>tai_khoan_goi</c> coi như dùng gói này. Câu seed viết tay.
    /// </summary>
    public partial class ThemGoiDichVu : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "goi_dich_vu",
                columns: table => new
                {
                    Id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ma = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ten = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    so_lo_trinh_pt_toi_da = table.Column<int>(type: "int", nullable: true),
                    so_lo_trinh_tu_tao_toi_da = table.Column<int>(type: "int", nullable: true),
                    so_tuan_tu_tao_toi_da = table.Column<int>(type: "int", nullable: true),
                    ngay_tao = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    nguoi_tao = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_chinh_sua = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    nguoi_chinh_sua = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_goi_dich_vu", x => x.Id);
                    table.CheckConstraint("CK_goi_dich_vu_so_lo_trinh_pt", "`so_lo_trinh_pt_toi_da` IS NULL OR `so_lo_trinh_pt_toi_da` >= 0");
                    table.CheckConstraint("CK_goi_dich_vu_so_lo_trinh_tu_tao", "`so_lo_trinh_tu_tao_toi_da` IS NULL OR `so_lo_trinh_tu_tao_toi_da` >= 0");
                    table.CheckConstraint("CK_goi_dich_vu_so_tuan_tu_tao", "`so_tuan_tu_tao_toi_da` IS NULL OR `so_tuan_tu_tao_toi_da` >= 0");
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "tai_khoan_goi",
                columns: table => new
                {
                    Id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    tai_khoan_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    goi_dich_vu_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_bat_dau = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    ngay_ket_thuc = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    ngay_tao = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    nguoi_tao = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_chinh_sua = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    nguoi_chinh_sua = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_tai_khoan_goi", x => x.Id);
                    table.CheckConstraint("CK_tai_khoan_goi_ngay", "`ngay_ket_thuc` IS NULL OR `ngay_ket_thuc` > `ngay_bat_dau`");
                    table.ForeignKey(
                        name: "FK_tai_khoan_goi_goi_dich_vu_goi_dich_vu_id",
                        column: x => x.goi_dich_vu_id,
                        principalTable: "goi_dich_vu",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_tai_khoan_goi_tai_khoan_tai_khoan_id",
                        column: x => x.tai_khoan_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_goi_dich_vu_ma",
                table: "goi_dich_vu",
                column: "ma",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_tai_khoan_goi_goi_dich_vu_id",
                table: "tai_khoan_goi",
                column: "goi_dich_vu_id");

            migrationBuilder.CreateIndex(
                name: "IX_tai_khoan_goi_tai_khoan_id_ngay_ket_thuc",
                table: "tai_khoan_goi",
                columns: new[] { "tai_khoan_id", "ngay_ket_thuc" });

            migrationBuilder.Sql(
                "INSERT INTO `goi_dich_vu` (`Id`, `ma`, `ten`, `ngay_tao`) " +
                "VALUES ('0193f0f1-0000-7000-8000-000000000001', 'free', 'Miễn phí', UTC_TIMESTAMP(6));");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "tai_khoan_goi");

            migrationBuilder.DropTable(
                name: "goi_dich_vu");
        }
    }
}
