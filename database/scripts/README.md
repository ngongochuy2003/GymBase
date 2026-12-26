# SQL hỗ trợ

Chỉ thêm script khi có nhu cầu setup/vận hành hoặc data fix cụ thể.
Mỗi script cần mô tả môi trường áp dụng, điều kiện trước khi chạy, cách kiểm tra
kết quả, transaction và rollback nếu áp dụng. Không đặt credentials trong SQL.
Thay đổi schema ứng dụng phải đi qua EF Core migrations của backend.

## `tao-seed-khu-vuc.py`

Sinh `Migrations/Sql/SeedKhuVuc.sql` (tỉnh/thành và phường/xã) từ file Excel danh sách đơn vị hành chính; không
kết nối database. Chạy từ gốc repo: `python database/scripts/tao-seed-khu-vuc.py <file.xlsx>`. SQL do migration
`SeedDanhMuc` chạy. Migration đã áp dụng ở đâu đó thì không sinh đè file này: danh sách đổi thì thêm migration mới.

## `nap-anh-seed-lo-trinh.mjs`

Nạp 24 ảnh mẫu lên MinIO cho seed `database/seeds/02-lo-trinh.sql` (chỉ dùng ở máy dev). Điều kiện trước: đã chạy seed 01 và 02, MinIO
đang chạy, có `ffmpeg` trong PATH. Chạy từ gốc repo: `node database/scripts/nap-anh-seed-lo-trinh.mjs`. Chạy lại an toàn (ghi đè cùng khóa).
Không có credentials riêng: dùng `minioadmin` mặc định của MinIO dev, đổi bằng biến môi trường (xem đầu file).

## `nap-anh-seed-bai-viet.mjs`

Nạp 11 ảnh và 2 video mẫu (dựng bằng ffmpeg từ ba ảnh Pexels) lên MinIO cho seed `database/seeds/03-bai-viet.sql` (chỉ dùng ở máy dev). Điều kiện trước: đã chạy seed 01 và 03, MinIO đang chạy, có `ffmpeg` trong PATH. Chạy từ gốc repo: `node database/scripts/nap-anh-seed-bai-viet.mjs`. Chạy lại an toàn (ghi đè cùng khóa); cấu hình MinIO như script lộ trình.

## `nap-anh-seed-tin-nhan.mjs`

Nạp 4 ảnh, 2 video và 1 ghi âm mẫu (dựng bằng ffmpeg) lên MinIO cho seed `database/seeds/04-tin-nhan.sql` (chỉ dùng ở máy dev). Điều kiện trước: đã chạy seed 01 và 04, MinIO đang chạy, có `ffmpeg` trong PATH. Chạy từ gốc repo: `node database/scripts/nap-anh-seed-tin-nhan.mjs`. Chạy lại an toàn (ghi đè cùng khóa). Sau khi API chạy, worker nền tự tạo ảnh xem trước cho các tệp này.
