#!/usr/bin/env bash
# Cài đặt lần đầu trên máy chủ mới: kiểm tra điều kiện, build image, tạo bảng, xin chứng chỉ HTTPS, bật mọi dịch vụ
# rồi kiểm tra từng địa chỉ. Một bước lỗi giữa chừng thì sửa xong chạy lại cả script được.
#   ./scripts/tao-env.sh <tên-miền-gốc> <IPv4-công-khai> <email>     # một lần, tạo .env
#   ./scripts/cai-dat.sh
# Cập nhật phiên bản về sau dùng ./scripts/deploy.sh.
set -euo pipefail
cd "$(dirname "$0")/.."

loi() { echo "LỖI: $*" >&2; exit 1; }
buoc() { echo; echo "==> $*"; }

command -v docker >/dev/null || loi "Chưa cài Docker. Cài bằng:  curl -fsSL https://get.docker.com | sh"
docker compose version >/dev/null 2>&1 || loi "Thiếu Docker Compose v2 (gói docker-compose-plugin)."
command -v curl >/dev/null || loi "Thiếu curl (apt install curl)."
[ -f .env ] || loi "Chưa có .env. Tạo bằng:  ./scripts/tao-env.sh <tên-miền-gốc> <IPv4-công-khai> <email>"
set -a; . ./.env; set +a
compose() { docker compose --env-file .env "$@"; }

# Mọi tên miền nginx phục vụ. LIVEKIT_NODE_IP là IPv4 công khai của máy chủ.
ten_mien=("${API_DOMAIN}" "${FILES_DOMAIN}" "${LIVEKIT_DOMAIN}" "${ADMIN_DOMAIN}" "${LEGAL_DOMAIN}")

buoc "Kiểm tra tên miền đã trỏ về ${LIVEKIT_NODE_IP}"
sai=0
for ten in "${ten_mien[@]}"; do
  dia_chi="$(getent ahostsv4 "${ten}" | awk 'NR == 1 { print $1 }' || true)"
  if [ "${dia_chi}" = "${LIVEKIT_NODE_IP}" ]; then
    echo "  ${ten} -> ${dia_chi}"
  else
    echo "  ${ten} -> ${dia_chi:-chưa có bản ghi} (cần ${LIVEKIT_NODE_IP})"
    sai=1
  fi
done
[ "${sai}" = 0 ] || loi "Tạo bản ghi A cho các tên miền trên, chờ vài phút rồi chạy lại. Dùng Cloudflare thì tắt proxy (đám mây cam) cho các bản ghi này."

ram_mb="$(awk '/^MemTotal/ { print int($2 / 1024) }' /proc/meminfo)"
if [ "${ram_mb}" -lt 7000 ]; then
  echo "CẢNH BÁO: máy chủ có ${ram_mb} MB RAM. Dịch vụ kiểm duyệt cần khoảng 3 GB, build image cần khoảng 2 GB; dưới 8 GB nên"
  echo "thêm swap trước khi chạy tiếp, hoặc đặt MODERATION_MEM_LIMIT nhỏ hơn trong .env."
fi

buoc "Kiểm tra cấu hình thông báo đẩy"
bash ./scripts/canh-bao-push.sh

buoc "Build image (lần đầu khoảng 10 đến 20 phút)"
compose --profile tools build

buoc "Khởi động MySQL và tạo bảng"
compose up -d mysql
compose --profile tools run --rm migrate

buoc "Xin chứng chỉ HTTPS"
./scripts/init-letsencrypt.sh

buoc "Bật mọi dịch vụ (lần đầu tải thêm model kiểm duyệt, khoảng 350 MB)"
compose up -d --remove-orphans

# Chứng chỉ thử (LETSENCRYPT_STAGING=1) không được máy nào tin nên phải bỏ kiểm tra chứng chỉ.
tham_so_curl=(--silent --output /dev/null --max-time 10 --write-out '%{http_code}')
[ "${LETSENCRYPT_STAGING:-0}" = "1" ] && tham_so_curl+=(--insecure)

# kiem_tra <mô tả> <url> <mã HTTP mong đợi>: thử lại tối đa 2 phút vì dịch vụ cần thời gian khởi động.
loi_kiem_tra=0
kiem_tra() {
  local ma=""
  for _ in $(seq 1 24); do
    ma="$(curl "${tham_so_curl[@]}" "$2" || true)"
    [ "${ma}" = "$3" ] && { echo "  ĐẠT   $1: $2 (${ma})"; return 0; }
    sleep 5
  done
  echo "  LỖI   $1: $2 trả ${ma:-không kết nối được}, cần $3"
  loi_kiem_tra=1
}

buoc "Kiểm tra từng địa chỉ"
kiem_tra "API" "https://${API_DOMAIN}/health" 200
kiem_tra "Kho tệp (MinIO)" "https://${FILES_DOMAIN}/" 403
kiem_tra "LiveKit" "https://${LIVEKIT_DOMAIN}/" 200
kiem_tra "Trang quản trị" "https://${ADMIN_DOMAIN}/" 200
kiem_tra "Trang pháp lý" "https://${LEGAL_DOMAIN}/" 200

echo
compose ps --all --format 'table {{.Service}}\t{{.State}}\t{{.Status}}'
[ "${loi_kiem_tra}" = 0 ] || loi "Có địa chỉ chưa đạt. Xem log:  docker compose --env-file .env logs --tail 100 <tên service>"

cat <<THONG_BAO

Xong. Việc tiếp theo:
  1. Tạo tài khoản quản trị:  ./scripts/tao-admin.sh <email> "<họ tên>"   rồi đăng nhập https://${ADMIN_DOMAIN}
  2. Build app mobile với EXPO_PUBLIC_API_URL=https://${API_DOMAIN} (docs/onboarding/build-android.md).
  3. Đặt lịch sao lưu (README.md, mục Sao lưu và khôi phục).
  4. Bật thông báo đẩy nếu bước kiểm tra ở trên có cảnh báo (README.md, mục Thông báo đẩy).
THONG_BAO
