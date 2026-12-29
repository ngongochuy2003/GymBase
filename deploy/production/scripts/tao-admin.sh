#!/usr/bin/env bash
# Tạo tài khoản quản trị: đăng ký qua API (để mật khẩu được băm đúng cách) rồi nâng quyền Admin trong database.
#   ./scripts/tao-admin.sh <email> "<họ tên>"
# Mật khẩu được hỏi lúc chạy: không hiện trên màn hình, không nằm trong lịch sử lệnh. Email đã có tài khoản thì chỉ
# nâng quyền, không đổi mật khẩu.
set -euo pipefail
cd "$(dirname "$0")/.."

loi() { echo "LỖI: $*" >&2; exit 1; }

[ $# -eq 2 ] || loi "Cách dùng: ./scripts/tao-admin.sh <email> \"<họ tên>\""
email="$1"; ho_ten="$2"
# Email được ghép vào câu SQL bên dưới nên chỉ nhận các ký tự an toàn.
[[ "$email" =~ ^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$ ]] || loi "Email không hợp lệ: ${email}"
[ -f .env ] || loi "Chưa có .env."
set -a; . ./.env; set +a
compose() { docker compose --env-file .env "$@"; }

# sql <câu lệnh>: chạy trong container mysql, in kết quả không kèm tên cột. Đóng stdin để lệnh không đọc mất phần
# mật khẩu sắp nhập.
sql() {
  compose exec -T mysql sh -c 'exec mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE" --batch --skip-column-names -e "$1"' sh "$1" 2>/dev/null </dev/null
}
# Chuỗi JSON: thoát dấu \ và ".
json() { printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g'; }

if [ "$(sql "SELECT COUNT(*) FROM tai_khoan WHERE email = '${email}'")" = "0" ]; then
  read -r -s -p "Mật khẩu cho ${email} (từ 8 ký tự): " mat_khau; echo
  read -r -s -p "Nhập lại mật khẩu: " mat_khau_lai; echo
  [ "${mat_khau}" = "${mat_khau_lai}" ] || loi "Hai lần nhập không giống nhau."
  [ "${#mat_khau}" -ge 8 ] || loi "Mật khẩu phải từ 8 ký tự."

  tra_loi="$(mktemp)"
  trap 'rm -f "$tra_loi"' EXIT
  # Thân request đi qua stdin để mật khẩu không hiện trong danh sách tiến trình.
  ma="$(printf '{"ho_ten":"%s","email":"%s","mat_khau":"%s","dong_y_dieu_khoan":true}' "$(json "${ho_ten}")" "${email}" "$(json "${mat_khau}")" \
    | curl --silent --output "$tra_loi" --write-out '%{http_code}' --max-time 20 \
        -X POST "https://${API_DOMAIN}/api/v1/web/auth/register" \
        -H 'Content-Type: application/json' -H "Origin: https://${ADMIN_DOMAIN}" --data-binary @- || true)"
  unset mat_khau mat_khau_lai
  [ "${ma}" = "200" ] || { cat "$tra_loi" >&2; echo >&2; loi "Đăng ký không thành công (HTTP ${ma:-không kết nối được})."; }
  echo "Đã đăng ký ${email}."
else
  echo "${email} đã có tài khoản: chỉ nâng quyền, giữ nguyên mật khẩu."
fi

sql "UPDATE tai_khoan SET vai_tro = 'Admin' WHERE email = '${email}'"
[ "$(sql "SELECT vai_tro FROM tai_khoan WHERE email = '${email}'")" = "Admin" ] || loi "Không nâng được quyền cho ${email}."
echo "${email} đã là Admin. Đăng nhập https://${ADMIN_DOMAIN} rồi bật đăng nhập hai lớp ở mục Bảo mật."
