# Seed data

Chỉ chứa dữ liệu giả cho development/test. Seed chạy có chủ đích, không tự chạy khi khởi động
và không chạy trên production.

Chạy sau khi đã áp hết EF migration, bằng client MySQL bất kỳ (Workbench, DBeaver, `mysql` CLI), chọn database `gymbase`:

```bash
mysql -u root -p gymbase < database/seeds/01-nguoi-dung-ket-ban.sql
```

| File | Nội dung |
| --- | --- |
| `01-nguoi-dung-ket-ban.sql` | 4 PT, 10 học viên (email `@gymbase.test`, mật khẩu `GymBase@123`) và quan hệ kết bạn ở đủ trạng thái, để thử mời học viên vào lộ trình. Chạy lại được; điền `@email_cua_toi` để tài khoản thật làm bạn với hai PT |
| `02-lo-trinh.sql` | Hai lộ trình của PT Minh Khôi: một lộ trình đơn (học viên Minh Quân, tuần 3/8) và một lộ trình nhóm (Mai Anh, Khánh Vy đang tham gia, Đức Long chờ chấp nhận, tuần 2/12). Có ảnh bìa, bữa ăn, bài tập, check-in ở đủ trạng thái, cân nặng, ảnh cơ thể. Ngày tính từ hôm nay nên lộ trình luôn đang chạy. Chạy lại sẽ tạo lại hai lộ trình này từ đầu |
| `03-bai-viet.sql` | 12 bài viết (văn bản, ảnh, video, hỗn hợp) của PT và học viên seed, kèm lượt thích và bình luận. **Xóa toàn bộ bài viết đang có** (kể cả bài thật), tương tác và tệp đính kèm của chúng rồi tạo lại. Cần `01-nguoi-dung-ket-ban.sql`; nạp ảnh, video bằng `nap-anh-seed-bai-viet.mjs` |
| `04-tin-nhan.sql` | 4 cuộc trò chuyện trực tiếp (một cuộc đang chờ chấp nhận) và 1 Nhóm chat, có tin chữ, ảnh, video, ghi âm, tin thu hồi, cảm xúc, tin chưa đọc; đều có PT Minh Khôi hoặc Khánh Vy. Chỉ xóa và tạo lại dữ liệu seed (ID tiền tố `00000000-5eed-`); hai cuộc có sẵn (Minh Khôi và Minh Quân, Nhóm tăng cơ 12 tuần) được thay tin rác ("Hi", "a") bằng nội dung thật và thêm tin mới, tin khác không bị đụng tới. Cần `01-nguoi-dung-ket-ban.sql`; nạp tệp bằng `nap-anh-seed-tin-nhan.mjs` |
| `05-quan-tri.sql` | Tài khoản Admin để đăng nhập web quản trị (email và mật khẩu ghi ở đầu file). Chạy độc lập, chạy lại được |
| `06-du-lieu-quan-tri.sql` | Dữ liệu cho mọi màn của web quản trị: thêm 22 tài khoản rải trong 30 ngày, PT chờ duyệt và bị từ chối, gói dịch vụ, bài viết, lộ trình đủ trạng thái, ảnh cần kiểm duyệt, báo cáo, thông báo đã gửi, nhật ký. Cần `01`, `03`, `05`; chạy lại `03` thì chạy lại file này. Ảnh và chứng chỉ chỉ có dòng trong DB, chưa có tệp trên kho lưu trữ nên mở ra báo không tải được |

## Lộ trình mẫu và ảnh

`02-lo-trinh.sql` cần `01-nguoi-dung-ket-ban.sql` chạy trước. Sau khi chạy SQL, nạp ảnh lên MinIO (bật MinIO bằng `infrastructure/docker/docker-compose.minio.yml`, máy cần có `ffmpeg`):

```bash
node database/scripts/nap-anh-seed-lo-trinh.mjs
```

Script cắt ba ảnh Pexels trong `apps/mobile/assets/images` thành 24 ảnh và tải lên đúng khóa S3 mà SQL đã ghi (`*/seed/*`), nên chạy SQL xong mà chưa nạp ảnh thì app hiện ô ảnh trống. Đổi địa chỉ hoặc khóa MinIO bằng biến môi trường `MINIO_URL`, `MINIO_BUCKET`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`.
