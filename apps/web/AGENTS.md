# Web (`apps/web`): quy tắc phải giữ

React SPA (Vite). `admin/` là trang quản trị, `shared/` là phần dùng chung, `user/` chưa tạo, `legal/` là trang pháp lý tĩnh (không phải React, xem [trang-phap-ly.md](../../docs/onboarding/trang-phap-ly.md)). Mỗi app là một package, đăng nhập
và deploy riêng.

**Chiều phụ thuộc:** `app → features → core → @gymbase/web-shared`. Feature dùng feature khác qua `index.ts` của nó. App chỉ
import `shared` qua các cửa trong `exports` (`/api`, `/auth`, `/ui`…). ESLint chặn khi sai chiều; không tắt luật để lách.

**Đặt code ở đâu:** dùng cho từ hai app trở lên, hoặc không dính nghiệp vụ, thì vào `shared`; còn lại nằm trong feature của app.
Trước khi viết mới, tìm trong `shared/src` (`ui`, `components`, `hooks`, `lib`).

**Màn mới:** một thư mục trong `admin/src/features/<tên-tiếng-việt-không-dấu>` và một dòng trong `admin/src/app/navigation.ts`.
CRUD dùng `createCrudApi`, `createCrudHooks`, `useListParams`, `DataTable`; mẫu là `features/tai-khoan`. Danh sách có tham số hay thao tác
riêng dùng `fetchPage`, `usePageQuery`, `QueryTable`, `useActionMutation`; mẫu là `features/bai-viet`. Đổi nhiều tham số URL cùng lúc thì gọi
`setParams` một lần.

**Nhãn enum:** khai bằng `taoBoNhan` (`core/nhan.ts`), hiện bằng `NhanBadge`; dùng từ hai feature thì đặt ở `core/nhan-chung.ts`.

**Gọi API:** chỉ trong `api/` của feature, qua `apiClient` ở `core/runtime.ts`; component không gọi HTTP. Tên trường giữ
snake_case như backend trả. Trạng thái danh sách (trang, tìm, lọc, sắp xếp) nằm trên URL.

**Lỗi:** đổ lỗi API vào form bằng `applyApiError`; không tự in nội dung lỗi 5xx.

**Bảo mật:** không ghi access token ra storage; không dùng `dangerouslySetInnerHTML`; không đặt khóa trong biến `VITE_*`;
đường dẫn chuyển hướng lấy từ URL phải qua `safeRedirectPath`. Ẩn nút theo quyền chỉ là trình bày, backend mới quyết định quyền.

**Giao diện:** Tailwind với token màu trong `shared/src/theme/tokens.css`; không hardcode hex. Màu theo khu: khai `tone` ở
`navigation.ts`, thành phần bên trong dùng màu `section` (không gọi thẳng `--tone-*`). Chữ trên màn hình viết tiếng Việt.

Kiểm tra: `pnpm web:check` và `pnpm --filter "@gymbase/web-*" format:check`.

## Tài liệu: mở khi

| Khi bạn | Mở |
| --- | --- |
| Cài đặt, cấu hình, chạy, gặp lỗi khi chạy | [chay-web.md](../../docs/onboarding/chay-web.md) |
| Cần cây thư mục, lý do thiết kế, bảo mật, thêm app user | [web-base.md](../../docs/onboarding/web-base.md) |
| Cần API và quy tắc nghiệp vụ của trang quản trị | [quan-tri.md](../../docs/api/quan-tri.md) |
| Đụng đăng nhập, token (web chuyển sang cookie: mục 4.1) | [xac-thuc.md](../../docs/api/xac-thuc.md) |
| Đọc response, lỗi, phân trang | [quy-uoc-response.md](../../docs/api/quy-uoc-response.md) |
| Dùng sort, filter | [sort-va-filter.md](../../docs/api/sort-va-filter.md) |
