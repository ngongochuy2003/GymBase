#!/usr/bin/env bash
# Xin chứng chỉ Let's Encrypt lần đầu (một chứng chỉ cho mọi tên miền trong .env, lưu theo tên API_DOMAIN) và khởi
# động nginx. Chạy một lần sau khi điền .env, và chạy lại khi đổi hoặc thêm tên miền:
#   ./scripts/init-letsencrypt.sh
#
# nginx cần chứng chỉ mới khởi động được, còn Let's Encrypt cần nginx đang chạy để xác thực qua cổng 80. Vì vậy: tạo
# chứng chỉ tạm, bật nginx, xin chứng chỉ thật, xóa chứng chỉ tạm, nạp lại nginx.
# Khi máy chủ đã có chứng chỉ thật (chạy lại để thêm tên miền) thì không qua chứng chỉ tạm: chứng chỉ đang dùng được
# giữ nguyên cho tới khi Let's Encrypt cấp xong bản mới, nên xin lỗi cũng không làm mất HTTPS.
set -euo pipefail
cd "$(dirname "$0")/.."

[ -f .env ] || { echo "Chưa có .env (copy từ .env.example)." >&2; exit 1; }
set -a; . ./.env; set +a
: "${API_DOMAIN:?đặt API_DOMAIN trong .env}"
: "${FILES_DOMAIN:?đặt FILES_DOMAIN trong .env}"
: "${LIVEKIT_DOMAIN:?đặt LIVEKIT_DOMAIN trong .env}"
: "${ADMIN_DOMAIN:?đặt ADMIN_DOMAIN trong .env}"
: "${LEGAL_DOMAIN:?đặt LEGAL_DOMAIN trong .env}"
: "${LETSENCRYPT_EMAIL:?đặt LETSENCRYPT_EMAIL trong .env}"

# Mọi tên miền nginx phục vụ; thêm tên miền mới thì thêm vào đây và vào nginx/templates.
ten_mien=("${API_DOMAIN}" "${FILES_DOMAIN}" "${LIVEKIT_DOMAIN}" "${ADMIN_DOMAIN}" "${LEGAL_DOMAIN}")
tham_so_ten_mien=()
for ten in "${ten_mien[@]}"; do tham_so_ten_mien+=(-d "${ten}"); done

compose() { docker compose --env-file .env "$@"; }
cert_dir="/etc/letsencrypt/live/${API_DOMAIN}"
renewal="/etc/letsencrypt/renewal/${API_DOMAIN}.conf"

staging=()
[ "${LETSENCRYPT_STAGING:-0}" = "1" ] && staging=(--staging)

# Chứng chỉ thật: certbot đã cấp (có file renewal) và không phải bản thử lấy từ máy chủ staging.
co_chung_chi_that() {
  compose run --rm --no-deps --entrypoint sh certbot -c "[ -f '${renewal}' ] && ! grep -q 'acme-staging' '${renewal}'"
}

if co_chung_chi_that; then
  if [ "${#staging[@]}" -gt 0 ]; then
    echo "Máy chủ đang có chứng chỉ thật; không xin bản thử đè lên. Đặt LETSENCRYPT_STAGING=0 rồi chạy lại." >&2
    exit 1
  fi
  echo "==> Đã có chứng chỉ thật: giữ nguyên trong lúc xin lại cho ${ten_mien[*]}"
  compose up -d nginx
else
  echo "==> Tạo chứng chỉ tạm cho ${ten_mien[*]}"
  compose run --rm --no-deps --entrypoint sh certbot -c "
    rm -rf '${cert_dir}' '/etc/letsencrypt/archive/${API_DOMAIN}' '${renewal}' &&
    mkdir -p '${cert_dir}' &&
    openssl req -x509 -nodes -newkey rsa:2048 -days 1 \
      -keyout '${cert_dir}/privkey.pem' -out '${cert_dir}/fullchain.pem' -subj '/CN=localhost'"

  echo "==> Khởi động nginx (và các service nó phụ thuộc)"
  compose up -d nginx

  echo "==> Xin chứng chỉ thật từ Let's Encrypt"
  compose run --rm --no-deps --entrypoint sh certbot -c "
    rm -rf '${cert_dir}' '/etc/letsencrypt/archive/${API_DOMAIN}' '${renewal}'"
fi

# --keep-until-expiring: chứng chỉ còn hạn và đủ tên miền thì không xin lại. --renew-with-new-domains: danh sách tên miền
# đổi thì xin lại ngay mà không hỏi.
compose run --rm --no-deps --entrypoint certbot certbot certonly --webroot -w /var/www/certbot \
  --cert-name "${API_DOMAIN}" "${tham_so_ten_mien[@]}" --email "${LETSENCRYPT_EMAIL}" --agree-tos --no-eff-email \
  --non-interactive --keep-until-expiring --renew-with-new-domains "${staging[@]}"

echo "==> Nạp lại nginx với chứng chỉ thật"
compose exec nginx nginx -s reload
echo "Xong. Kiểm tra: curl -I https://${API_DOMAIN}/health"
echo "Các tên miền còn lại chỉ trả lời sau khi chạy 'docker compose --env-file .env up -d' (xem README.md)."
