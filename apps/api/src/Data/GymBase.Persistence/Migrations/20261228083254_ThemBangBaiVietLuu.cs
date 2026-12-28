using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GymBase.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ThemBangBaiVietLuu : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "bai_viet_luu",
                columns: table => new
                {
                    tai_khoan_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    bai_viet_id = table.Column<string>(type: "varchar(36)", maxLength: 36, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ngay_luu = table.Column<DateTime>(type: "datetime(6)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_bai_viet_luu", x => new { x.tai_khoan_id, x.bai_viet_id });
                    table.ForeignKey(
                        name: "FK_bai_viet_luu_bai_viet_bai_viet_id",
                        column: x => x.bai_viet_id,
                        principalTable: "bai_viet",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_bai_viet_luu_tai_khoan_tai_khoan_id",
                        column: x => x.tai_khoan_id,
                        principalTable: "tai_khoan",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_bai_viet_luu_bai_viet_id",
                table: "bai_viet_luu",
                column: "bai_viet_id");

            migrationBuilder.CreateIndex(
                name: "IX_bai_viet_luu_tai_khoan_id_ngay_luu",
                table: "bai_viet_luu",
                columns: new[] { "tai_khoan_id", "ngay_luu" },
                descending: new[] { false, true });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "bai_viet_luu");
        }
    }
}
