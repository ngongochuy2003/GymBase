using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GymBase.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ThemChiMucTimKiemBaiViet : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Chỉ mục ngram bỏ mọi cụm chứa stopword tiếng Anh ("a", "i"...), làm "Mai", "lai" không ra kết quả.
            // Phải tắt trước khi tạo chỉ mục; đặt theo phiên để máy nào chạy migration cũng đúng.
            migrationBuilder.Sql("SET SESSION innodb_ft_enable_stopword = 0;");

            migrationBuilder.CreateIndex(
                name: "IX_bai_viet_noi_dung",
                table: "bai_viet",
                column: "noi_dung")
                .Annotation("MySql:FullTextIndex", true)
                .Annotation("MySql:FullTextParser", "ngram");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_bai_viet_noi_dung",
                table: "bai_viet");
        }
    }
}
