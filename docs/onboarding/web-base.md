# Web base

> **Ngày viết:** 26/12/2026 · **Trạng thái:** đã dựng `apps/web/shared` và `apps/web/admin` (đăng nhập, khung quản trị, màn
> Tài khoản). `apps/web/user` chưa tạo. Lint, typecheck, 27 test và bản build đều qua. Đã chạy thử trên Chrome bằng bản build có
> CSP với API thật ở chế độ Production và MySQL 8.4 (đăng nhập, khôi phục phiên, danh sách, tạo, sửa, xóa, đặt lại mật khẩu, đăng
> xuất, hai tab cùng lúc).

## 1. Quyết định

| Vấn đề | Chọn | Lý do |
| --- | --- | --- |
| Framework | React 19 SPA, build bằng Vite (thay hướng Next.js ghi trước đây) | Trang quản trị không cần SEO; API đã là ASP.NET riêng |
| Admin và user | **Hai app riêng**, đăng nhập riêng, deploy riêng | Người dùng thường không tải mã của trang quản trị; hai bên phát hành độc lập |
| Phần dùng chung | Một package `@gymbase/web-shared`, app dùng thẳng mã nguồn TypeScript (không build riêng) | Sửa là thấy ngay, không có bước build trung gian |
| Thư viện | TanStack Query, Axios, React Hook Form, Zod, Tailwind 3 (cùng bộ với mobile); React Router, Radix, Vitest | Cả nhóm dùng một cách viết |
| Màu | Token trong `shared/src/theme/tokens.css`, khớp `apps/mobile/global.css` | Một nguồn: `Tài liệu dự án/GymBase_Color_Palette.html` |

Cần Node 24.13 (`.node-version`); React Router 8 và Vitest 5 không chạy trên Node 20.

## 2. Cây thư mục

```text
apps/web/
├── eslint.base.mjs  tsconfig.base.json  .prettierrc.json   # cấu hình chung của mọi package web
├── shared/                      # @gymbase/web-shared
│   ├── tailwind-preset.js       # tên màu, font
│   ├── vite-csp-plugin.js       # Content-Security-Policy cho bản build
│   └── src/
│       ├── api/                 # client HTTP, ApiError (ProblemDetails), phân trang, createCrudApi
│       ├── auth/                # token, phiên, SessionProvider, RequireAuth, GuestOnly
│       ├── config/              # kiểm tra biến môi trường
│       ├── lib/                 # cn, định dạng ngày và số, đổ lỗi API vào form, chặn chuyển hướng ra ngoài
│       ├── ui/                  # thành phần thuần hiển thị: Button, Input, Select, Dialog, Table, Badge, Card
│       ├── hooks/               # useListParams (trạng thái danh sách trên URL), createCrudHooks
│       ├── components/          # DataTable, Pagination, SearchInput, FormField, ConfirmDialog, các trạng thái tải/lỗi/trống
│       └── theme/tokens.css
└── admin/                       # @gymbase/web-admin
    └── src/
        ├── app/                 # ghép app: providers, router, navigation, layouts, trang lỗi
        ├── core/                # env, runtime (client API + phiên của app này), query client
        └── features/
            ├── auth/            # màn đăng nhập
            └── tai-khoan/       # api/ hooks/ schemas/ components/ pages/ config/ types.ts index.ts
```

## 3. Chiều phụ thuộc

```text
app  →  features  →  core  →  @gymbase/web-shared
shared:  components → hooks, ui → lib ;  auth → api ;  (api, auth, config, lib) không biết giao diện
```

- Feature chỉ dùng feature khác qua `index.ts` của nó; không import `app/`.
- `core` không import `features` hay `app`.
- Trong `shared`: `api`, `auth`, `config`, `lib` không import `ui`, `components`, `hooks`; `ui` không gọi API, không đọc phiên.
- App chỉ import `shared` qua các cửa đã khai báo ở `exports` (`@gymbase/web-shared/api`, `/auth`, `/ui`…), không với vào file bên trong.

ESLint chặn các vi phạm trên (`eslint.config.mjs` của từng package), nên `pnpm web:check` lỗi khi sai chiều.

## 4. Bảo mật

| Rủi ro | Cách xử lý | Ở đâu |
| --- | --- | --- |
| Lộ access token | Chỉ giữ trong bộ nhớ của tab, không ghi vào storage; tải lại trang thì đổi refresh token lấy cái mới | `shared/src/auth/auth-transport.ts` |
| Lộ refresh token | Nằm trong cookie `HttpOnly; Secure; SameSite=Strict` do backend đặt, JavaScript không đọc được; `localStorage` chỉ có dấu "đang có phiên" ([xac-thuc.md](../api/xac-thuc.md), mục 4.1) | `RefreshTokenCookie.cs` (API), `shared/src/auth/session-marker.ts` |
| CSRF (cookie tự gửi theo request) | Backend chỉ nhận request ghi có `Origin` thuộc `Cors:AllowedOrigins`; API khác dùng Bearer token nên không bị | `RequireAllowedOriginAttribute.cs` (API) |
| Hai tab cùng xoay refresh token (server coi là dùng lại token cũ) | Khóa giữa các tab bằng Web Locks; trình duyệt luôn gửi cookie mới nhất | `auth-transport.ts` |
| Đăng xuất ở một tab, tab khác còn phiên | Nghe sự kiện `storage`: mất dấu phiên là về trạng thái khách | `auth-transport.ts` |
| XSS | Không dùng `dangerouslySetInnerHTML`; bản build có Content-Security-Policy chặn script ngoài và script nội tuyến, chỉ cho gọi API đúng origin | `shared/vite-csp-plugin.js` |
| Chuyển hướng ra trang ngoài sau đăng nhập | Chỉ nhận đường dẫn nội bộ | `shared/src/lib/safe-redirect.ts` |
| Người dùng thường vào trang quản trị | App từ chối và thu hồi phiên vừa tạo. Đây chỉ là dẫn đường: **backend vẫn kiểm tra `Admin` ở từng request** | `SessionProvider` (`canAccess`), `admin/src/core/runtime.ts` |
| Dữ liệu của người trước còn trong máy | Hết phiên thì xóa toàn bộ cache dữ liệu | `admin/src/app/app.tsx` |
| Lộ chi tiết lỗi | Lỗi 5xx chỉ hiện câu chung; trang lỗi không in stack | `shared/src/api/api-error.ts` |
| Secret trong bundle | Biến `VITE_*` là công khai: chỉ đặt URL, không đặt khóa | `.env.example` |

Máy chủ tĩnh (nginx) khi deploy phải tự trả các header mà thẻ meta không đặt được:

```nginx
add_header Content-Security-Policy "frame-ancestors 'none'" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
```

và trả `index.html` cho mọi đường dẫn không phải file (`try_files $uri /index.html`). Cấu hình deploy production chưa làm.

## 5. Chạy

Cài đặt, cấu hình, lệnh và lỗi thường gặp: [chay-web.md](chay-web.md). Quy tắc code ngắn gọn: [apps/web/AGENTS.md](../../apps/web/AGENTS.md).

## 6. Thêm một màn CRUD

Backend có controller kế thừa `BaseCrudController` thì phía web chỉ cần:

1. `features/<ten>/types.ts`: kiểu DTO, input tạo và sửa.
2. `api/`: `createCrudApi<Dto, Create, Update>(apiClient, '/duong-dan')`.
3. `hooks/`: `createCrudHooks('<ten>', api)` cho `useList`, `useCreate`, `useUpdate`, `useRemove`.
4. `pages/`: `useListParams()` + `DataTable` (khai báo cột) + `Pagination`; form dùng `FormField` và `applyApiError`.
5. `index.ts` xuất trang; thêm **một dòng** vào `admin/src/app/navigation.ts` (menu và route cùng đọc từ đó).

Mẫu đầy đủ: `admin/src/features/tai-khoan`.

## 7. Thêm app user

Tạo `apps/web/user` như `admin` (`package.json` tên `@gymbase/web-user`, `vite.config.ts` cổng khác, ví dụ 5174), gọi
`createAuthRuntime({ apiBaseUrl, appId: 'user' })` và không truyền `canAccess`. Thêm origin của nó vào `Cors:AllowedOrigins`.
Kênh `/api/v1/web` hiện mới có auth, feed, users, kiểm duyệt, báo cáo: các màn người dùng khác cần backend bổ sung endpoint trước.

## 8. Chưa làm

- Màn kiểm duyệt và báo cáo của Admin (API đã có).
- Deploy production (nginx, tên miền riêng cho trang quản trị).
- Chế độ tối: token màu tối đã có trong `tokens.css`, chưa có nút bật.
