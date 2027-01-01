#!/usr/bin/env bash
# Cảnh báo khi thông báo đẩy chưa gửi thật được tới điện thoại. Chỉ nhắc, không làm dừng triển khai.
# deploy.sh và cai-dat.sh tự gọi; chạy tay: bash ./scripts/canh-bao-push.sh
set -euo pipefail
cd "$(dirname "$0")/.."

khoa="secrets/fcm.json"
# Lấy dòng cuối như Docker Compose; bỏ dấu nháy và ký tự xuống dòng kiểu Windows.
nha_cung_cap="$(sed -n 's/^PUSH_PROVIDER=//p' .env | tail -n 1 | tr -d "\"'\r" | sed 's/[[:space:]]*\(#.*\)\{0,1\}$//')"
huong_dan="Xem README.md, mục Thông báo đẩy (Firebase)."

if [ "${nha_cung_cap^^}" != "FCM" ]; then
  echo "CẢNH BÁO: PUSH_PROVIDER=${nha_cung_cap:-(trống)}, điện thoại KHÔNG nhận được thông báo đẩy. ${huong_dan}" >&2
elif [ ! -f "${khoa}" ] || [ ! -s "${khoa}" ]; then
  echo "CẢNH BÁO: PUSH_PROVIDER=FCM nhưng thiếu ${khoa}, API sẽ không khởi động được. ${huong_dan}" >&2
fi
