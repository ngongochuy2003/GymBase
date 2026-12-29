#!/usr/bin/env bash
# Tạo deploy/production/.env từ .env.example: điền tên miền, IP máy chủ và sinh ngẫu nhiên mọi mật khẩu, khóa.
#   ./scripts/tao-env.sh <tên-miền-gốc> <IPv4-công-khai> <email>
# Ví dụ:  ./scripts/tao-env.sh example.com 203.0.113.10 admin@example.com
#
# Tên miền con theo quy ước: api., files., livekit., admin. của tên miền gốc; trang pháp lý nằm ở chính tên miền gốc.
# Muốn khác thì sửa .env sau khi tạo. Email chỉ gửi cho Let's Encrypt để nhận cảnh báo chứng chỉ sắp hết hạn.
set -euo pipefail
cd "$(dirname "$0")/.."

loi() { echo "LỖI: $*" >&2; exit 1; }

[ $# -eq 3 ] || loi "Cách dùng: ./scripts/tao-env.sh <tên-miền-gốc> <IPv4-công-khai> <email>"
ten_mien="$1"; ip="$2"; email="$3"

[[ "$ten_mien" =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$ ]] || loi "Tên miền không hợp lệ: ${ten_mien} (viết thường, không kèm https://)."
[[ "$ip" =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]] || loi "IPv4 không hợp lệ: ${ip}"
[[ "$email" =~ ^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$ ]] || loi "Email không hợp lệ: ${email}"
command -v openssl >/dev/null || loi "Thiếu openssl (apt install openssl)."
[ -f .env.example ] || loi "Không thấy .env.example."
# Mật khẩu database và các khóa không được đổi sau lần chạy đầu, nên không bao giờ ghi đè.
[ ! -f .env ] || loi ".env đã có, không ghi đè. Sửa tay, hoặc xóa đi nếu máy chủ chưa từng chạy."

umask 077
tam="$(mktemp .env.XXXXXX)"
trap 'rm -f "$tam" "$tam.moi"' EXIT
cp .env.example "$tam"

# dat <TÊN> <giá trị>: thay dòng TÊN=... Dùng awk vì giá trị Base64 chứa / + = làm hỏng biểu thức sed.
dat() {
  grep -q "^$1=" "$tam" || loi "Không thấy biến $1 trong .env.example."
  awk -v ten="$1" -v gia_tri="$2" 'index($0, ten "=") == 1 { print ten "=" gia_tri; next } { print }' "$tam" > "$tam.moi"
  mv "$tam.moi" "$tam"
}
# Chỉ chữ và số: dùng được trong connection string và URL.
hex() { openssl rand -hex "$1"; }
base64_ngau_nhien() { openssl rand -base64 "$1" | tr -d '\n'; }

dat API_DOMAIN "api.${ten_mien}"
dat FILES_DOMAIN "files.${ten_mien}"
dat LIVEKIT_DOMAIN "livekit.${ten_mien}"
dat ADMIN_DOMAIN "admin.${ten_mien}"
dat LEGAL_DOMAIN "${ten_mien}"
dat LETSENCRYPT_EMAIL "${email}"
dat LIVEKIT_NODE_IP "${ip}"

dat MYSQL_PASSWORD "$(hex 24)"
dat MYSQL_ROOT_PASSWORD "$(hex 24)"
dat Jwt__SigningKey "$(base64_ngau_nhien 48)"
dat BaoMat__KhoaMaHoa "$(base64_ngau_nhien 32)"
dat S3_ACCESS_KEY "gymbase"
dat S3_SECRET_KEY "$(hex 24)"
dat LIVEKIT_API_SECRET "$(hex 32)"
dat MODERATION_INTERNAL_API_KEY "$(hex 32)"

mv "$tam" .env
chmod 600 .env
trap - EXIT

cat <<THONG_BAO
Đã tạo .env (quyền 600). Trước khi cài đặt, tạo các bản ghi A sau, cùng trỏ về ${ip}:
  api.${ten_mien}
  files.${ten_mien}
  livekit.${ten_mien}
  admin.${ten_mien}
  ${ten_mien}
Mở cổng ở tường lửa của nhà cung cấp máy chủ: 80/tcp, 443/tcp, 7881/tcp, 7882/udp.
Rồi chạy:  ./scripts/cai-dat.sh
Sao một bản .env ra nơi an toàn: mất file này thì không giải mã được dữ liệu đăng nhập hai lớp và không vào lại được database.
THONG_BAO
