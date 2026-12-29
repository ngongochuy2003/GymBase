# Triển khai production (một VPS)

Môi trường **thật**, tách hẳn khỏi [development](../development/README.md): project Docker `gymbase-prod` (container, volume, mạng
riêng), `.env` riêng, mật khẩu và khóa riêng. Đừng dùng lại giá trị của dev ở đây.

```text
Internet ──443──▶ nginx ──▶ api ──▶ mysql          certbot gia hạn chứng chỉ
                  (HTTPS)  (nội bộ)  (nội bộ)      file tải lên: S3 bên ngoài
```

Chỉ nginx mở cổng (80, 443). API và MySQL chỉ thấy nhau trong mạng nội bộ Docker. **Không mở cổng API hay MySQL ra ngoài**: API
tin header `X-Forwarded-For` do nginx đặt (cho rate limit và audit log), mở cổng trực tiếp thì client tự giả IP được.

| File | Việc |
| --- | --- |
| `compose.yml` | nginx, certbot, mysql, api (build từ mã nguồn); `migrate` là công cụ chạy tay (profile `tools`) |
| `nginx/templates/default.conf.template` | HTTP chuyển sang HTTPS, proxy tới API, đặt `X-Forwarded-*` |
| `scripts/init-letsencrypt.sh` | Xin chứng chỉ lần đầu (chạy một lần) |
| `scripts/deploy.sh` | Sao lưu, build image, áp migration, khởi động lại API |
| `scripts/backup.sh` | Sao lưu database ra `backups/` |
| `.env.example` | Danh sách biến cấu hình |

Máy chủ **tự build** image từ mã nguồn (`git pull` rồi build), không kéo image từ registry. Cần khoảng 5 đến 6 GB đĩa trống cho image nền, cache build và MySQL; nên có ổ từ 20 GB.

## Chuẩn bị máy chủ (một lần)

1. Linux có Docker Engine và Docker Compose v2; mở cổng 80 và 443 ở tường lửa.
2. Tên miền (`API_DOMAIN`) có bản ghi A/AAAA trỏ về IP máy chủ.
3. Bucket S3 (hoặc dịch vụ tương thích) và khóa truy cập chỉ có quyền trên bucket đó.
4. Cài `git`, rồi clone repo (cần cả `apps/api` và `infrastructure/docker` để build, không chỉ `deploy/production`) và tạo `.env`:

```bash
git clone <url-repo> gymbase && cd gymbase/deploy/production
cp .env.example .env && chmod 600 .env
# điền .env: API_DOMAIN, LETSENCRYPT_EMAIL, MYSQL_*, Jwt__SigningKey (openssl rand -base64 48), BaoMat__KhoaMaHoa (openssl rand -base64 32), S3_*...
```

## Gọi điện, thông báo đẩy, model kiểm duyệt

- **Gọi thoại, gọi video:** tạo project LiveKit (LiveKit Cloud hoặc máy chủ riêng có TURN), điền `LIVEKIT_URL`, `LIVEKIT_API_KEY`,
  `LIVEKIT_API_SECRET`, và đặt webhook của project về `https://<API_DOMAIN>/webhooks/livekit`.
- **Thông báo đẩy:** tải khóa service account của project Firebase ([thong-bao-fcm.md](../../docs/onboarding/thong-bao-fcm.md)),
  đặt vào `secrets/fcm.json` (thư mục đã bị git bỏ qua; user trong container, uid 1654, phải đọc được), rồi đặt `PUSH_PROVIDER=FCM`.
- **Model kiểm duyệt ảnh, video:** tải một lần trước khi bật, nếu không thì ảnh và video không được duyệt để hiển thị:

```bash
mkdir -p secrets ../../services/moderation-ai/model_cache
docker compose --env-file .env build moderation-ai
docker compose --env-file .env run --rm --no-deps -u "$(id -u):$(id -g)" -e HOME=/tmp -e HF_HUB_OFFLINE=0 -e TRANSFORMERS_OFFLINE=0 -v "$PWD/../../services/moderation-ai/model_cache:/app/model_cache" moderation-ai python scripts/download_model.py --output-dir /app/model_cache
```

## Lần triển khai đầu tiên

```bash
# Chạy thử với LETSENCRYPT_STAGING=1 trước để khỏi chạm giới hạn của Let's Encrypt, rồi đặt về 0 và chạy lại.
./scripts/init-letsencrypt.sh                 # chứng chỉ HTTPS (script này bật nginx và các service phụ thuộc)
docker compose --env-file .env up -d mysql
docker compose --env-file .env --profile tools run --rm --build migrate    # build migrator, tạo bảng và danh mục
docker compose --env-file .env up -d --build
curl -I https://<API_DOMAIN>/health           # 200
```

Chưa có cơ chế tạo Admin tự động. Đăng ký một tài khoản thường rồi cấp quyền trực tiếp trong DB (MySQL chỉ mở nội bộ,
kết nối từ VPS hoặc qua `docker compose exec`):

```sql
UPDATE tai_khoan SET vai_tro = 'Admin' WHERE email = '<email-vừa-đăng-ký>';
```

Mobile: đặt `EXPO_PUBLIC_API_URL=https://<API_DOMAIN>` (không kèm `/api/v1/mob`).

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

## Lệnh thường dùng

```bash
docker compose --env-file .env ps
docker compose --env-file .env logs -f api          # log ra console, mỗi service giữ tối đa 5 x 10 MB
docker compose --env-file .env restart api
```

Image và cache build cũ dồn lên sau mỗi lần cập nhật; dọn định kỳ bằng `docker image prune -f` và `docker builder prune -f`.

## Chưa có trong cấu hình này

- **Giám sát và cảnh báo** (uptime, dung lượng đĩa, lỗi 5xx): cần dịch vụ riêng.
- **iOS push và cuộc gọi đến khi khóa máy:** cần Apple Developer và khóa APNs, chưa cấu hình.
- **Đăng nhập Google:** để trống `GOOGLE_WEB_CLIENT_ID` thì `/auth/google` luôn trả 401.
- **Nhiều instance API:** bộ đếm đăng nhập và rate limit nằm trong bộ nhớ (xem `docs/api/xac-thuc.md`), nên chỉ chạy một instance.
- **Quản lý bí mật tập trung** (Vault, Docker secrets): hiện bí mật nằm ở `.env` (`chmod 600`).
- Chứng chỉ Let's Encrypt và đường gia hạn chưa được thử với tên miền thật trong repo này; hãy chạy `init-letsencrypt.sh`
  với `LETSENCRYPT_STAGING=1` trước và kiểm tra `docker compose logs certbot` sau vài ngày.
