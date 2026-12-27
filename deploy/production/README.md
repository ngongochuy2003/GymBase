# Triển khai production (một VPS)

Môi trường **thật**, tách hẳn khỏi [development](../development/README.md): project Docker `gymbase-prod` (container, volume, mạng
riêng), `.env` riêng, mật khẩu và khóa riêng. Đừng dùng lại giá trị của dev ở đây.

```text
Internet ──443──▶ nginx ─┬─ API_DOMAIN ─────▶ api ──▶ mysql     certbot gia hạn chứng chỉ
                 (HTTPS) ├─ FILES_DOMAIN ───▶ minio             (kho tệp: ảnh, video tải lên)
                         └─ LIVEKIT_DOMAIN ─▶ livekit           (điều khiển cuộc gọi)
Internet ──7881/tcp, 7882/udp──────────────▶ livekit            (âm thanh, hình ảnh cuộc gọi)
```

Ra internet chỉ có nginx (80, 443) và hai cổng media của LiveKit. API, MySQL và MinIO chỉ thấy nhau trong mạng nội bộ
Docker. **Không mở cổng API hay MySQL ra ngoài**: API tin header `X-Forwarded-For` do nginx đặt (cho rate limit và audit
log), mở cổng trực tiếp thì client tự giả IP được.

| File | Việc |
| --- | --- |
| `compose.yml` | nginx, certbot, mysql, minio, livekit, moderation-ai, api (build từ mã nguồn); `migrate` là công cụ chạy tay (profile `tools`) |
| `nginx/templates/00-chung.conf.template` | Phần chung: chứng chỉ, định dạng log, HTTP chuyển sang HTTPS |
| `nginx/templates/default.conf.template` | Proxy tới API, đặt `X-Forwarded-*` |
| `nginx/templates/files.conf.template` | Proxy tới MinIO cho thiết bị tải tệp lên và về |
| `nginx/templates/livekit.conf.template` | Proxy WebSocket tới LiveKit |
| `scripts/init-letsencrypt.sh` | Xin một chứng chỉ cho cả ba tên miền (chạy một lần, chạy lại khi đổi tên miền) |
| `scripts/deploy.sh` | Sao lưu, build image, áp migration, khởi động lại API |
| `scripts/backup.sh` | Sao lưu database ra `backups/` |
| `.env.example` | Danh sách biến cấu hình |

Máy chủ **tự build** image từ mã nguồn (`git pull` rồi build), không kéo image từ registry. Cần khoảng 5 đến 6 GB đĩa trống cho image nền, cache build và MySQL; nên có ổ từ 20 GB.

## Chuẩn bị máy chủ (một lần)

1. Linux có Docker Engine và Docker Compose v2. Mở ở tường lửa (của nhà cung cấp VPS và của máy): 80/tcp, 443/tcp,
   7881/tcp, 7882/udp. Ngoài các cổng này và cổng SSH, không mở cổng nào khác.
2. Ba tên miền có bản ghi A trỏ về IP máy chủ, ví dụ `api.`, `files.`, `livekit.` của cùng một tên miền gốc
   (`API_DOMAIN`, `FILES_DOMAIN`, `LIVEKIT_DOMAIN`). Kiểm tra bằng `dig +short <tên-miền>` trước khi xin chứng chỉ.
3. Biết IPv4 công khai của máy chủ (`curl -4 ifconfig.me`) để điền `LIVEKIT_NODE_IP`.
4. Cài `git`, rồi clone repo (cần cả `apps/api` và `infrastructure/docker` để build, không chỉ `deploy/production`) và tạo `.env`:

```bash
git clone <url-repo> gymbase && cd gymbase/deploy/production
cp .env.example .env && chmod 600 .env
# điền .env: ba tên miền, LETSENCRYPT_EMAIL, MYSQL_*, Jwt__SigningKey (openssl rand -base64 48),
# BaoMat__KhoaMaHoa (openssl rand -base64 32), S3_ACCESS_KEY và S3_SECRET_KEY (tài khoản MinIO), LIVEKIT_*,
# MODERATION_INTERNAL_API_KEY...
```

5. Tải model kiểm duyệt vào `services/moderation-ai/model_cache` (container `moderation-ai` đọc thư mục này), theo mục 2
   của [README dịch vụ](../../services/moderation-ai/README.md).

## Lần triển khai đầu tiên

```bash
# Chạy thử với LETSENCRYPT_STAGING=1 trước để khỏi chạm giới hạn của Let's Encrypt, rồi đặt về 0 và chạy lại.
# (Chạy lại trên máy chủ đã có chứng chỉ thật, ví dụ để thêm tên miền: script giữ chứng chỉ đang dùng và từ chối bản thử.)
./scripts/init-letsencrypt.sh                 # chứng chỉ HTTPS (script này bật nginx và các service phụ thuộc)
docker compose --env-file .env up -d mysql
docker compose --env-file .env --profile tools run --rm --build migrate    # build migrator, tạo bảng và danh mục
docker compose --env-file .env up -d --build
curl -I https://<API_DOMAIN>/health           # 200
curl -i https://<FILES_DOMAIN>/               # 403 kèm XML AccessDenied: MinIO đã trả lời qua nginx
curl -i https://<LIVEKIT_DOMAIN>/             # 200, nội dung OK
docker compose --env-file .env logs minio-init   # "Bucket created successfully" (hoặc bucket đã có)
```

Nếu `minio-init` không tạo được bucket, tạo tay: `ssh -L 9001:127.0.0.1:9001 <máy-chủ>`, mở `http://localhost:9001`,
đăng nhập bằng `S3_ACCESS_KEY` và `S3_SECRET_KEY`, tạo bucket đúng tên `S3_BUCKET` (để riêng tư, không bật public).

Chưa có cơ chế tạo Admin tự động. Đăng ký một tài khoản thường rồi cấp quyền trực tiếp trong DB (MySQL chỉ mở nội bộ,
kết nối từ VPS hoặc qua `docker compose exec`):

```sql
UPDATE tai_khoan SET vai_tro = 'Admin' WHERE email = '<email-vừa-đăng-ký>';
```

Mobile: đặt `EXPO_PUBLIC_API_URL=https://<API_DOMAIN>` (không kèm `/api/v1/mob`) rồi build lại
([build-android.md](../../docs/onboarding/build-android.md)). App nhận địa chỉ kho tệp và LiveKit từ API, không cần khai
thêm.

Thử sau khi cài bản build mới: đăng bài có ảnh (ảnh hiện lại được là kho tệp thông), gọi thoại giữa hai máy dùng 4G và
Wi-Fi khác nhau (nghe được nhau là cổng 7881, 7882 thông).

## Cập nhật phiên bản

```bash
git pull
./scripts/deploy.sh
```

Script sao lưu DB, build image từ mã nguồn đang checkout, áp migration rồi khởi động lại API. Nếu build hoặc migration lỗi thì dừng, API cũ vẫn chạy.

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
- MinIO, LiveKit và ba file nginx mới **chưa được chạy thử trên máy chủ thật**. Lần đầu triển khai hãy kiểm tra đủ các
  lệnh `curl` ở mục "Lần triển khai đầu tiên" và hai phép thử trên app.
- **Giám sát và cảnh báo** (uptime, dung lượng đĩa, lỗi 5xx): cần dịch vụ riêng.
- **Thông báo đẩy thật:** `NOTIFICATION_SIMULATE_MODE=true` mặc định, chỉ giả lập; gửi thật cần cấu hình Firebase.
- **Đăng nhập Google:** để trống `GOOGLE_WEB_CLIENT_ID` thì `/auth/google` luôn trả 401.
- **Nhiều instance API:** bộ đếm đăng nhập và rate limit nằm trong bộ nhớ (xem `docs/api/xac-thuc.md`), nên chỉ chạy một instance.
- **Quản lý bí mật tập trung** (Vault, Docker secrets): hiện bí mật nằm ở `.env` (`chmod 600`).
- Chứng chỉ Let's Encrypt và đường gia hạn chưa được thử với tên miền thật trong repo này; hãy chạy `init-letsencrypt.sh`
  với `LETSENCRYPT_STAGING=1` trước và kiểm tra `docker compose logs certbot` sau vài ngày.
