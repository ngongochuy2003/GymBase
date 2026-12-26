using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GymBase.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ThemThuTuTinNhan : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "thu_tu",
                table: "tin_nhan",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<long>(
                name: "thu_tu_thay_doi",
                table: "tin_nhan",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<long>(
                name: "thu_tu_cuoi",
                table: "cuoc_tro_chuyen",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            // Đánh số tin cũ theo (ngay_gui, Id) trong từng hội thoại, rồi đặt bộ đếm; làm trước khi tạo unique index.
            migrationBuilder.Sql(@"
UPDATE `tin_nhan` t
JOIN (
    SELECT `Id`, ROW_NUMBER() OVER (PARTITION BY `cuoc_tro_chuyen_id` ORDER BY `ngay_gui`, `Id`) AS rn
    FROM `tin_nhan`
) x ON x.`Id` = t.`Id`
SET t.`thu_tu` = x.rn, t.`thu_tu_thay_doi` = x.rn;");

            migrationBuilder.Sql(@"
UPDATE `cuoc_tro_chuyen` c
SET c.`thu_tu_cuoi` = COALESCE((SELECT MAX(t.`thu_tu`) FROM `tin_nhan` t WHERE t.`cuoc_tro_chuyen_id` = c.`Id`), 0);");

            migrationBuilder.CreateIndex(
                name: "IX_tin_nhan_cuoc_tro_chuyen_id_thu_tu",
                table: "tin_nhan",
                columns: new[] { "cuoc_tro_chuyen_id", "thu_tu" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_tin_nhan_cuoc_tro_chuyen_id_thu_tu_thay_doi",
                table: "tin_nhan",
                columns: new[] { "cuoc_tro_chuyen_id", "thu_tu_thay_doi" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_tin_nhan_cuoc_tro_chuyen_id_thu_tu",
                table: "tin_nhan");

            migrationBuilder.DropIndex(
                name: "IX_tin_nhan_cuoc_tro_chuyen_id_thu_tu_thay_doi",
                table: "tin_nhan");

            migrationBuilder.DropColumn(
                name: "thu_tu",
                table: "tin_nhan");

            migrationBuilder.DropColumn(
                name: "thu_tu_thay_doi",
                table: "tin_nhan");

            migrationBuilder.DropColumn(
                name: "thu_tu_cuoi",
                table: "cuoc_tro_chuyen");
        }
    }
}
