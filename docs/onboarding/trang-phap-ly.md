# Trang pháp lý (`apps/web/legal`)

Bốn tài liệu công khai mà Google Play và App Store yêu cầu, mỗi tài liệu có bản tiếng Việt và tiếng Anh: Chính sách quyền
riêng tư, Điều khoản sử dụng, Tiêu chuẩn cộng đồng, Xóa tài khoản và dữ liệu. Site tĩnh, không cần JavaScript, không gọi API.

## 1. Lệnh (tại gốc repo)

| Lệnh | Việc làm |
| --- | --- |
| `pnpm web:legal` | Dựng rồi xem thử tại `http://localhost:5190` (đổi cổng bằng biến `PORT`) |
| `pnpm web:legal:build` | Dựng vào `apps/web/legal/dist` |
| `pnpm web:check` | Có kiểm tra nội dung trang pháp lý (xem mục 3) |

## 2. Sửa ở đâu

| Cần đổi | Sửa |
| --- | --- |
| Đơn vị vận hành, email, phiên bản, ngày hiệu lực, thêm tài liệu hoặc ngôn ngữ | `apps/web/legal/site.config.mjs` |
| Nội dung | `apps/web/legal/content/<vi hoặc en>/<slug>.html` |
| Khung trang (đầu trang, mục lục, chân trang) | `apps/web/legal/src/page.mjs` |
| Giao diện | `apps/web/legal/src/styles.css` |

Quy ước trong tệp nội dung:

- Mỗi mục là `<section id="<slug>-<số>"><h2>Số. Tiêu đề</h2>…</section>`; mục lục tự sinh từ `<h2>`.
- Email và tên đơn vị viết `{{email}}`, `{{operatorName}}`, `{{studioName}}` (lấy từ `site.config.mjs`).
- Liên kết sang tài liệu khác viết `href="doc:<slug>"` hoặc `href="doc:<slug>#<slug>-<số>"`; bản dựng tự đổi theo ngôn ngữ.
- Bảng chỉ cần `<th>` và `<td>`; nhãn cột cho màn hẹp (`data-label`) tự sinh.
- Sửa bản tiếng Việt thì sửa luôn bản tiếng Anh: hai bản phải cùng bộ mục.

## 3. Kiểm tra tự động

`pnpm web:check` dừng với lỗi khi: hai ngôn ngữ lệch bộ mục, `id` mục sai thứ tự, liên kết `#…` hoặc `doc:…` không có đích,
còn `{{biến}}` chưa khai trong `site.config.mjs`.

## 4. Triển khai

Đưa toàn bộ nội dung `apps/web/legal/dist/` lên một nơi host tĩnh có HTTPS (GitHub Pages, nginx…). Mọi liên kết là tương
đối nên đặt ở gốc tên miền hay trong thư mục con đều chạy.

Bộ production đã làm sẵn việc này: trang pháp lý được build vào image `web` và chạy ở tên miền `LEGAL_DOMAIN`
([deploy/production](../../deploy/production/README.md)); sửa nội dung xong chỉ cần `./scripts/deploy.sh` trên máy chủ.

| Trang | Đường dẫn (tiếng Việt) | Tiếng Anh |
| --- | --- | --- |
| Chính sách quyền riêng tư | `/privacy-policy/` (trang gốc `/` cũng hiện tài liệu này) | `/en/privacy-policy/` |
| Điều khoản sử dụng | `/terms-of-service/` | `/en/terms-of-service/` |
| Tiêu chuẩn cộng đồng (có tiêu chuẩn an toàn trẻ em ở mục 4) | `/community-guidelines/` | `/en/community-guidelines/` |
| Xóa tài khoản và dữ liệu | `/delete-account/` | `/en/delete-account/` |

Sau khi có địa chỉ thật:

- Mobile: đặt `EXPO_PUBLIC_TERMS_URL` và `EXPO_PUBLIC_PRIVACY_URL` (xem `apps/mobile/src/core/config/env.ts`, `TODO(LEGAL)`).
- Google Play Console: Privacy policy, Data safety (URL xóa tài khoản), Child safety standards (URL
  `/community-guidelines/#community-guidelines-4`).
- App Store Connect: Privacy Policy URL; điều khoản dùng làm EULA riêng nếu khai.

## 5. Khi nào phải sửa nội dung

Nội dung phải khớp với app đang phát hành. Sửa trang này trong cùng thay đổi khi: thêm hoặc bỏ quyền thiết bị, thêm SDK hoặc
dịch vụ bên thứ ba, đổi nơi đặt máy chủ hay lưu tệp, bật thu phí, đổi độ tuổi tối thiểu, đổi cách báo cáo, chặn hoặc xóa tài
khoản. Đổi nội dung có ý nghĩa thì tăng `version` và `effectiveDate`.
