# Triển khai production (một VPS)

Môi trường **thật**, tách hẳn khỏi [development](../development/README.md): project Docker `gymbase-prod` (container, volume, mạng
riêng), `.env` riêng, mật khẩu và khóa riêng. Đừng dùng lại giá trị của dev ở đây.

```text
Internet ──443──▶ nginx ─┬─ API_DOMAIN ─────▶ api ──▶ mysql     certbot gia hạn chứng chỉ
                 (HTTPS) ├─ FILES_DOMAIN ───▶ minio             (kho tệp: ảnh, video tải lên)
                         ├─ LIVEKIT_DOMAIN ─▶ livekit           (điều khiển cuộc gọi)
                         ├─ ADMIN_DOMAIN ───▶ web :8080         (trang quản trị)
                         └─ LEGAL_DOMAIN ───▶ web :8081         (trang pháp lý)
Internet ──7881/tcp, 7882/udp──────────────▶ livekit            (âm thanh, hình ảnh cuộc gọi)
```

Ra internet chỉ có nginx (80, 443) và hai cổng media của LiveKit. API, MySQL và MinIO chỉ thấy nhau trong mạng nội bộ
Docker. **Không mở cổng API hay MySQL ra ngoài**: API tin header `X-Forwarded-For` do nginx đặt (cho rate limit và audit
log), mở cổng trực tiếp thì client tự giả IP được.

| File | Việc |
| --- | --- |
| `compose.yml` | nginx, certbot, mysql, minio, livekit, web, moderation-ai, api (đều build từ mã nguồn); `migrate` là công cụ chạy tay (profile `tools`) |
| `nginx/templates/00-chung.conf.template` | Phần chung: chứng chỉ, định dạng log, HTTP chuyển sang HTTPS |
| `nginx/templates/default.conf.template` | Proxy tới API, đặt `X-Forwarded-*` |
| `nginx/templates/files.conf.template` | Proxy tới MinIO cho thiết bị tải tệp lên và về |
| `nginx/templates/livekit.conf.template` | Proxy WebSocket tới LiveKit |
| `nginx/templates/admin.conf.template`, `legal.conf.template` | Proxy tới container `web` (trang quản trị, trang pháp lý) |
| `scripts/tao-env.sh` | Tạo `.env`: điền tên miền, IP và sinh mọi mật khẩu, khóa |
| `scripts/cai-dat.sh` | Cài đặt lần đầu: kiểm tra, build, tạo bảng, xin chứng chỉ, bật dịch vụ, kiểm tra từng địa chỉ |
| `scripts/tao-admin.sh` | Tạo tài khoản quản trị |
| `scripts/init-letsencrypt.sh` | Xin một chứng chỉ cho mọi tên miền (`cai-dat.sh` gọi; chạy lại khi đổi tên miền) |
| `scripts/deploy.sh` | Cập nhật phiên bản: sao lưu, build image, áp migration, khởi động lại |
| `scripts/canh-bao-push.sh` | Nhắc khi thông báo đẩy chưa gửi thật được (`cai-dat.sh` và `deploy.sh` tự gọi) |
| `scripts/backup.sh` | Sao lưu database ra `backups/` |
| `.env.example` | Danh sách biến cấu hình |

Máy chủ **tự build** image từ mã nguồn (`git pull` rồi build), không kéo image từ registry. Nên có từ 4 vCPU, 8 GB RAM và
ổ 40 GB: image nền, cache build, model kiểm duyệt và MySQL chiếm khoảng 12 GB, còn lại cho tệp người dùng tải lên.

## Cài đặt lần đầu

**1. Tên miền.** Tạo năm bản ghi A cùng trỏ về IPv4 của máy chủ (ví dụ với tên miền gốc `example.com`):

| Bản ghi | Dùng cho | Biến trong `.env` |
| --- | --- | --- |
| `api.example.com` | API cho app và trang quản trị | `API_DOMAIN` |
| `files.example.com` | Tải ảnh, video lên và về | `FILES_DOMAIN` |
| `livekit.example.com` | Gọi thoại, video | `LIVEKIT_DOMAIN` |
| `admin.example.com` | Trang quản trị | `ADMIN_DOMAIN` |
| `example.com` | Trang pháp lý | `LEGAL_DOMAIN` |

Dùng Cloudflare thì tắt proxy (đám mây cam) cho các bản ghi này: cuộc gọi cần kết nối thẳng tới máy chủ.

**2. Tường lửa.** Ở trang quản lý của nhà cung cấp VPS, mở 80/tcp, 443/tcp, 7881/tcp, 7882/udp. Ngoài các cổng này và cổng
SSH, không mở cổng nào khác.

**3. Trên máy chủ** (Ubuntu 22.04 trở lên):

```bash
curl -fsSL https://get.docker.com | sh          # cài Docker Engine và Compose v2 (bỏ qua nếu đã có)
git clone <url-repo> gymbase && cd gymbase/deploy/production
./scripts/tao-env.sh <tên-miền-gốc> <IPv4-công-khai> <email>
./scripts/cai-dat.sh
./scripts/tao-admin.sh <email> "<họ tên>"
```

- `tao-env.sh` tạo `.env` với tên miền theo bảng trên và mọi mật khẩu, khóa sinh ngẫu nhiên. Email chỉ gửi cho Let's
  Encrypt. **Sao một bản `.env` ra nơi an toàn**; muốn tên miền khác quy ước thì sửa `.env` trước khi chạy bước sau.
- `cai-dat.sh` dừng ngay nếu tên miền chưa trỏ đúng, rồi build image (10 đến 20 phút), tạo bảng, xin chứng chỉ, bật mọi
  dịch vụ và kiểm tra năm địa chỉ. Lỗi giữa chừng thì sửa rồi chạy lại. Muốn thử trước mà không chạm giới hạn của Let's
  Encrypt: đặt `LETSENCRYPT_STAGING=1` trong `.env`, chạy, rồi đặt về `0` và chạy lại.
- `tao-admin.sh` hỏi mật khẩu, đăng ký tài khoản qua API rồi nâng quyền Admin. Đăng nhập `https://<ADMIN_DOMAIN>`, bật
  đăng nhập hai lớp ở mục **Bảo mật**; nên có ít nhất hai Admin để gỡ giúp nhau khi mất điện thoại.

`cai-dat.sh` làm lần lượt các lệnh sau, chạy tay từng lệnh khi cần dò lỗi:

```bash
docker compose --env-file .env --profile tools build
docker compose --env-file .env up -d mysql
docker compose --env-file .env --profile tools run --rm migrate    # tạo bảng và danh mục
./scripts/init-letsencrypt.sh                                       # chứng chỉ HTTPS, bật nginx
docker compose --env-file .env up -d --remove-orphans
curl -I https://<API_DOMAIN>/health           # 200
curl -i https://<FILES_DOMAIN>/               # 403 kèm XML AccessDenied: MinIO đã trả lời qua nginx
curl -i https://<LIVEKIT_DOMAIN>/             # 200, nội dung OK
curl -I https://<ADMIN_DOMAIN>/               # 200
curl -I https://<LEGAL_DOMAIN>/               # 200
docker compose --env-file .env logs minio-init         # "Bucket created successfully" (hoặc bucket đã có)
docker compose --env-file .env logs moderation-model   # "Hoàn tất!" ở lần đầu; các lần sau không in gì
```

Nếu `minio-init` không tạo được bucket, tạo tay: `ssh -L 9001:127.0.0.1:9001 <máy-chủ>`, mở `http://localhost:9001`,
đăng nhập bằng `S3_ACCESS_KEY` và `S3_SECRET_KEY`, tạo bucket đúng tên `S3_BUCKET` (để riêng tư, không bật public).

**4. App mobile.** Đặt trong `apps/mobile/.env.production` rồi build lại ([build-android.md](../../docs/onboarding/build-android.md)):

```text
EXPO_PUBLIC_API_URL=https://<API_DOMAIN>
EXPO_PUBLIC_TERMS_URL=https://<LEGAL_DOMAIN>/terms-of-service/
EXPO_PUBLIC_PRIVACY_URL=https://<LEGAL_DOMAIN>/privacy-policy/
```

App nhận địa chỉ kho tệp và LiveKit từ API, không cần khai thêm. Thử sau khi cài bản build mới: đăng bài có ảnh (ảnh hiện
lại được là kho tệp thông), gọi thoại giữa hai máy dùng 4G và Wi-Fi khác nhau (nghe được nhau là cổng 7881, 7882 thông).

## Thông báo đẩy (Firebase)

Mặc định `PUSH_PROVIDER=LOG`: điện thoại không nhận gì. Muốn gửi thật: tải khóa service account của project Firebase
([thong-bao-fcm.md](../../docs/onboarding/thong-bao-fcm.md)), đặt vào `secrets/fcm.json` (git đã bỏ qua thư mục này;
user trong container, uid 1654, phải đọc được), đặt `PUSH_PROVIDER=FCM` trong `.env` rồi
`docker compose --env-file .env up -d api`.

`cai-dat.sh` và `deploy.sh` in dòng `CẢNH BÁO` khi `PUSH_PROVIDER` khác `FCM` hoặc thiếu `secrets/fcm.json`. Đặt `FCM` mà
thiếu tệp khóa thì API dừng ngay lúc khởi động. App cũng phải được build kèm `google-services.json` của cùng project
Firebase ([build-android.md](../../docs/onboarding/build-android.md), mục 4).

## Cập nhật phiên bản

```bash
git pull
./scripts/deploy.sh
```

Script sao lưu DB, build image từ mã nguồn đang checkout (API, trang quản trị, trang pháp lý, kiểm duyệt), áp migration rồi
khởi động lại những dịch vụ có image mới. Nếu build hoặc migration lỗi thì dừng, bản cũ vẫn chạy.

**Rollback code:** `git checkout <commit cũ>` rồi chạy lại `./scripts/deploy.sh` (script in ra commit đang chạy). Migration không tự quay lui: nếu migration mới đã
đổi schema, khôi phục từ bản sao lưu trước đó, hoặc viết migration sửa tiếp.

## Sao lưu và khôi phục

```bash
./scripts/backup.sh                           # ra backups/gymbase-<UTC>.sql.gz
```

Chạy định kỳ bằng cron, ví dụ `0 2 * * * /đường/dẫn/deploy/production/scripts/backup.sh`. File nằm cùng máy chủ nên **phải sao
chép thêm ra nơi khác** (rclone, rsync, S3...). Khôi phục (ghi đè dữ liệu hiện tại, dừng API trước):

```bash
docker compose --env-file .env stop api
gunzip -c backups/gymbase-<...>.sql.gz | docker compose --env-file .env exec -T mysql sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"'
docker compose --env-file .env start api
```

MySQL bật binary log (giữ 7 ngày) nên có thể khôi phục theo thời điểm bằng `mysqlbinlog` khi cần; nó nằm trong volume `mysql_data`.

**Tệp người dùng tải lên** nằm trong volume `gymbase-prod_minio_data`, `backup.sh` không sao lưu phần này. Sao lưu riêng,
ví dụ nén cả volume rồi chép ra nơi khác:

```bash
docker run --rm -v gymbase-prod_minio_data:/data:ro -v "$PWD/backups":/backup alpine \
  tar czf "/backup/minio-$(date -u +%Y%m%dT%H%M%SZ).tar.gz" -C /data .
```

Mất database mà còn tệp, hoặc ngược lại, thì bài viết và tin nhắn mất ảnh: hai bản sao lưu phải đi cùng nhau.

## Lệnh thường dùng

```bash
docker compose --env-file .env ps
docker compose --env-file .env logs -f api          # log ra console, mỗi service giữ tối đa 5 x 10 MB
docker compose --env-file .env restart api
```

Image và cache build cũ dồn lên sau mỗi lần cập nhật; dọn định kỳ bằng `docker image prune -f` và `docker builder prune -f`.

## Đổi sang S3 bên ngoài

V1 lưu tệp ở MinIO trên cùng máy chủ. Khi chuyển sang S3 (hoặc dịch vụ tương thích), trong `compose.yml` đổi các biến
`Storage__*` của service `api` (`DefaultProvider: S3`, `Region`, `ServiceUrl`, bỏ `PublicServiceUrl`), bỏ hai service
`minio`, `minio-init`, file `files.conf.template` và `FILES_DOMAIN`. Tệp đã tải lên phải chép sang bucket mới trước.

## Chưa có trong cấu hình này

- **TURN cho LiveKit:** mạng chặn UDP vẫn gọi được qua 7881/tcp, nhưng mạng chỉ cho ra cổng 443 (một số mạng công ty) thì
  không gọi được.
- **Tài khoản MinIO riêng cho API:** API đang dùng tài khoản gốc của MinIO. MinIO không mở ra ngoài trừ đường tải tệp đã
  ký, nhưng nên tạo tài khoản chỉ có quyền trên một bucket khi có thời gian.
- **Sao lưu tệp tự động:** xem mục Sao lưu, hiện phải chạy tay hoặc tự đặt cron.
- **Chạy thử trên máy chủ thật:** cả bộ đã chạy thử trọn vẹn bằng Docker tại máy dev (ba script cài đặt, xin và gia hạn
  chứng chỉ với máy chủ ACME thử, tải ảnh qua MinIO, kiểm duyệt, đăng nhập trang quản trị), chưa chạy trên máy chủ có
  tên miền thật. Cuộc gọi giữa hai mạng khác nhau chỉ thử được trên máy chủ thật: làm hai phép thử trên app ở mục
  "Cài đặt lần đầu".
- **Giám sát và cảnh báo** (uptime, dung lượng đĩa, lỗi 5xx): cần dịch vụ riêng.
- **iOS push và cuộc gọi đến khi khóa máy:** cần Apple Developer và khóa APNs, chưa cấu hình.
- **Đăng nhập Google:** để trống `GOOGLE_WEB_CLIENT_ID` thì `/auth/google` luôn trả 401.
- **Nhiều instance API:** bộ đếm đăng nhập và rate limit nằm trong bộ nhớ (xem `docs/api/xac-thuc.md`), nên chỉ chạy một instance.
- **Quản lý bí mật tập trung** (Vault, Docker secrets): hiện bí mật nằm ở `.env` (`chmod 600`).
- Chứng chỉ Let's Encrypt và đường gia hạn chưa được thử với tên miền thật trong repo này; hãy chạy `init-letsencrypt.sh`
  với `LETSENCRYPT_STAGING=1` trước và kiểm tra `docker compose logs certbot` sau vài ngày.
