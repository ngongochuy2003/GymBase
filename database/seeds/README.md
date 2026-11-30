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
