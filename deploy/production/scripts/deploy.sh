#!/usr/bin/env bash
# Cập nhật phiên bản: triển khai mã nguồn đang checkout (sao lưu DB, build image, áp migration, khởi động lại dịch vụ
# có image mới). Cài đặt lần đầu thì dùng ./scripts/cai-dat.sh.
#   git pull && ./scripts/deploy.sh
# Rollback code: git checkout <commit cũ> rồi chạy lại (script in ra commit đang chạy). Rollback schema không tự động:
# khôi phục từ bản sao lưu.
set -euo pipefail
cd "$(dirname "$0")/.."

[ -f .env ] || { echo "Chưa có .env." >&2; exit 1; }

compose() { docker compose --env-file .env "$@"; }
commit="$(git rev-parse --short HEAD)"
dirty=""; [ -z "$(git status --porcelain -- ../../apps/api ../../apps/web ../../services ../../infrastructure/docker .)" ] || dirty=" (có thay đổi chưa commit)"
echo "Triển khai commit: ${commit}${dirty}"
bash ./scripts/canh-bao-push.sh

echo "==> Sao lưu database"
./scripts/backup.sh

echo "==> Build image"
compose --profile tools build

echo "==> Áp migration"
compose --profile tools run --rm migrate

echo "==> Khởi động lại các dịch vụ có image hoặc cấu hình mới"
compose up -d --remove-orphans

# File trong nginx/templates được gắn thẳng vào container, nên sửa chúng không làm compose tạo lại nginx. Dựng lại cấu
# hình từ template rồi nạp lại; kết nối đang mở không bị ngắt.
echo "==> Nạp lại cấu hình nginx"
compose exec -T nginx sh -c '/docker-entrypoint.d/20-envsubst-on-templates.sh && nginx -t -q && nginx -s reload'

bash ./scripts/canh-bao-push.sh
echo "Xong. Commit đang chạy: ${commit}. Để rollback: git checkout <commit cũ> rồi chạy lại script này."
