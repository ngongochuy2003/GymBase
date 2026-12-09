using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GymBase.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ThemNhomChatLoTrinh : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "thu_tu_vao",
                table: "thanh_vien_cuoc_tro_chuyen",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<string>(
                name: "lo_trinh_id",
                table: "cuoc_tro_chuyen",
                type: "varchar(36)",
                maxLength: 36,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_cuoc_tro_chuyen_lo_trinh_id",
                table: "cuoc_tro_chuyen",
                column: "lo_trinh_id",
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_cuoc_tro_chuyen_lo_trinh_lo_trinh_id",
                table: "cuoc_tro_chuyen",
                column: "lo_trinh_id",
                principalTable: "lo_trinh",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            // Lộ trình nhóm đã có trước migration này cũng cần Nhóm chat: PT và học viên đang tham gia hoặc đã kết thúc vào nhóm
            // từ đầu (thu_tu_vao = 0, chưa có tin nào). Học viên chưa trả lời lời mời thì vào khi nhận lời.
            migrationBuilder.Sql(@"
INSERT INTO `cuoc_tro_chuyen`
    (`Id`, `loai_cuoc_tro_chuyen`, `ten_nhom`, `lo_trinh_id`, `trang_thai_hoi_thoai`, `nguoi_khoi_tao_id`,
     `ngay_chap_nhan`, `thu_tu_cuoi`, `ngay_tao`, `ngay_cap_nhat`)
SELECT LOWER(UUID()), 'nhom', LEFT(lt.`ten_lo_trinh`, 120), lt.`Id`, 'da_chap_nhan', lt.`pt_id`,
       UTC_TIMESTAMP(6), 0, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6)
FROM `lo_trinh` lt
WHERE lt.`loai_lo_trinh` = 'nhom' AND lt.`pt_id` IS NOT NULL;");

            migrationBuilder.Sql(@"
INSERT INTO `thanh_vien_cuoc_tro_chuyen` (`cuoc_tro_chuyen_id`, `tai_khoan_id`, `ngay_tham_gia`, `tat_chuong`, `thu_tu_vao`)
SELECT c.`Id`, lt.`pt_id`, UTC_TIMESTAMP(6), 0, 0
FROM `cuoc_tro_chuyen` c JOIN `lo_trinh` lt ON lt.`Id` = c.`lo_trinh_id`
UNION ALL
SELECT c.`Id`, tv.`hoc_vien_id`, UTC_TIMESTAMP(6), 0, 0
FROM `cuoc_tro_chuyen` c
JOIN `lo_trinh_thanh_vien` tv ON tv.`lo_trinh_id` = c.`lo_trinh_id`
WHERE tv.`trang_thai` IN ('tham_gia', 'da_ket_thuc');");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Nhóm chat chỉ có nghĩa khi gắn với lộ trình, nên bỏ cả nhóm cùng tin và thành viên của nó.
            migrationBuilder.Sql(
                "DELETE FROM `tin_nhan` WHERE `cuoc_tro_chuyen_id` IN (SELECT `Id` FROM `cuoc_tro_chuyen` WHERE `lo_trinh_id` IS NOT NULL);");
            migrationBuilder.Sql(
                "DELETE FROM `thanh_vien_cuoc_tro_chuyen` WHERE `cuoc_tro_chuyen_id` IN (SELECT `Id` FROM `cuoc_tro_chuyen` WHERE `lo_trinh_id` IS NOT NULL);");
            migrationBuilder.Sql("DELETE FROM `cuoc_tro_chuyen` WHERE `lo_trinh_id` IS NOT NULL;");

            migrationBuilder.DropForeignKey(
                name: "FK_cuoc_tro_chuyen_lo_trinh_lo_trinh_id",
                table: "cuoc_tro_chuyen");

            migrationBuilder.DropIndex(
                name: "IX_cuoc_tro_chuyen_lo_trinh_id",
                table: "cuoc_tro_chuyen");

            migrationBuilder.DropColumn(
                name: "thu_tu_vao",
                table: "thanh_vien_cuoc_tro_chuyen");

            migrationBuilder.DropColumn(
                name: "lo_trinh_id",
                table: "cuoc_tro_chuyen");
        }
    }
}
