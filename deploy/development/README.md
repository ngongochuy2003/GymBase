# Development

Chạy MySQL, MinIO (S3 cục bộ), LiveKit (gọi thoại, video) và API trên máy dev bằng Docker. Môi trường **thật** nằm ở [../production](../production/README.md); hai môi trường
tách hẳn nhau:

| | Development (thư mục này) | Production (`../production`) |
| --- | --- | --- |
| Project Docker | `gymbase-dev` | `gymbase-prod` |
| File cấu hình | `.env` ở thư mục này | `.env` ở `../production` |
| API | build từ mã nguồn, `ASPNETCORE_ENVIRONMENT=Development` (có OpenAPI) | build từ mã nguồn trên VPS, `Production` |
| Truy cập | `API_PORT` (5020), MySQL ở `127.0.0.1:3307`, MinIO ở `127.0.0.1:9100`, HTTP | chỉ nginx (80, 443), HTTPS |
| Migration | tự chạy mỗi lần `up` | chạy tay, sao lưu trước |
| MySQL | không binary log | binary log, sao lưu định kỳ |
| File tải lên | MinIO trong Docker (bucket `gymbase-files`, tự tạo ở lần tải lên đầu) | S3 bên ngoài |

Dev và production không dùng chung container, volume, mạng hay mật khẩu; có thể chạy cùng lúc trên một máy mà không đụng nhau.

## Chạy

Cần Docker. Tạo `.env` từ `.env.example` (điền mật khẩu MySQL và `Jwt__SigningKey`) rồi:

```bash
cd deploy/development
cp .env.example .env
docker compose up --build -d      # build, áp migration, chạy API; API nghe ở http://localhost:5020
docker compose logs -f api
docker compose down               # giữ dữ liệu
docker compose down -v            # xóa cả dữ liệu (reset DB sạch)
```

Chưa có script seed Admin. Đăng ký tài khoản thường (app hoặc `POST /auth/register`) rồi cấp quyền trong DB:

```bash
docker compose exec -T mysql sh -c 'mysql -u root -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"' <<'SQL'
UPDATE tai_khoan SET vai_tro = 'Admin' WHERE email = '<email-vừa-đăng-ký>';
SQL
```

Thêm migration mới thì chạy lại `docker compose up --build -d`: `migrate` build lại bundle và áp phần còn thiếu.

## File tải lên (MinIO)

- Giao diện web quản lý bucket: `http://localhost:9101`, đăng nhập bằng `MINIO_ROOT_USER` và `MINIO_ROOT_PASSWORD` (mặc định
  `minioadmin`/`minioadmin`). S3 API ở `http://localhost:9100`.
- App tải thẳng lên MinIO bằng form đã ký và xem file bằng URL ký, nên **thiết bị phải với tới MinIO**: đặt `Storage__PublicServiceUrl` (biến môi trường của
  dịch vụ API) là địa chỉ máy chạy Docker mà thiết bị gọi được, ví dụ `http://192.168.1.10:9100`; máy ảo Android dùng `http://10.0.2.2:9100`. Chi tiết ở
  [upload-file.md](../../docs/architecture/upload-file.md), mục 9.
- Chạy API bằng tay mà chỉ muốn một MinIO: đặt `MINIO_PORT=9000`, `MINIO_CONSOLE_PORT=9001`, `MINIO_BIND=0.0.0.0` trong `.env` rồi
  `docker compose up -d minio` (MinIO chạy riêng ở dưới phải tắt vì trùng cổng).
- `docker compose down -v` xóa cả `minio_data` (mất file đã tải lên), nên nhớ xóa luôn dữ liệu MySQL tương ứng.
- File tải lên **trước khi** chuyển sang MinIO (cột `tep_tin.s3_bucket` là `LOCAL`) không còn đường đọc: endpoint đọc cũ và `migrate-to-s3` đã bị xóa
  ([ADR-0003](../../docs/adr/0003-upload-file-presigned-minio-s3.md)); dữ liệu cũ được xóa chứ không chuyển.
- MinIO chạy riêng ở `infrastructure/docker/docker-compose.minio.yml` (cổng 9000, 9001) dành cho lúc chạy API bằng tay; hai
  cái không đụng nhau vì khác cổng và khác volume.

## Gọi thoại, video (LiveKit)

- Dịch vụ `livekit` chạy cùng compose, cổng `7880` (signaling và API), `7881/tcp` và `50000-50100/udp` (media). Khác MySQL và MinIO, các cổng này mở cho **cả mạng LAN** để điện thoại thật cùng Wi-Fi nối được.
- Đặt `LIVEKIT_NODE_IP` trong `.env` là IP LAN của máy chạy Docker (`ip -4 addr`), mở tường lửa cho các cổng trên. Điện thoại và API đều dùng địa chỉ `ws://<LIVEKIT_NODE_IP>:7880`.
- Khóa dev mặc định `devkey` và một secret dev dài hơn 32 ký tự, khớp `LiveKit__*` của dịch vụ api; đổi bằng `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` (secret tối thiểu 32 ký tự).
- Webhook gọi về `http://api:8080/webhooks/livekit`. Nếu API chạy tay trên máy (không trong compose) thì đặt `LIVEKIT_WEBHOOK_URL=http://host.docker.internal:5020/webhooks/livekit` và cấu hình `LiveKit:Url`, `ApiKey`, `ApiSecret` cho API tay.
- Chỉ dùng được trong cùng mạng: không TLS, không TURN (mạng 4G không vào được); phần này của production làm ở #81.
- Chạy riêng một dịch vụ: `docker compose up -d livekit`.

## Ghi chú

- Debug bằng Visual Studio hay `dotnet run` vẫn nhanh hơn (breakpoint, hot reload); xem `docs/api/cach-chay-api.md`. Nếu API chạy tay
  đang giữ cổng 5020 thì đặt `API_PORT` khác trong `.env`.
- Dockerfile dùng chung với production: `infrastructure/docker/Dockerfile.api`.
- Mobile: `EXPO_PUBLIC_API_URL` trỏ `http://10.0.2.2:5020` (emulator Android) hoặc IP LAN của máy chạy Docker (thiết bị thật).
- Expo dev server chạy ngoài Docker để debug emulator/thiết bị thật.
