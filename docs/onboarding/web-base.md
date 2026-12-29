# Web base

> **Ngày viết:** 26/12/2026, cập nhật 27/12/2026 · **Trạng thái:** trang quản trị đủ các màn ở mục 2.1, đã chạy thử trên Chrome với
> API thật và MySQL 8.4. `apps/web/user` chưa tạo.

## 1. Quyết định

| Vấn đề | Chọn | Lý do |
| --- | --- | --- |
| Framework | React 19 SPA, build bằng Vite (thay hướng Next.js ghi trước đây) | Trang quản trị không cần SEO; API đã là ASP.NET riêng |
| Admin và user | **Hai app riêng**, đăng nhập riêng, deploy riêng | Người dùng thường không tải mã của trang quản trị; hai bên phát hành độc lập |
| Phần dùng chung | Một package `@gymbase/web-shared`, app dùng thẳng mã nguồn TypeScript (không build riêng) | Sửa là thấy ngay, không có bước build trung gian |
| Thư viện | TanStack Query, Axios, React Hook Form, Zod, Tailwind 3 (cùng bộ với mobile); React Router, Radix, Vitest | Cả nhóm dùng một cách viết |
| Màu | Token trong `shared/src/theme/tokens.css`, khớp `apps/mobile/src/shared/theme/palette.json` | Một nguồn: `Tài liệu dự án/GymBase_Color_Palette.html` |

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
│       ├── hooks/               # useListParams (trạng thái danh sách trên URL), usePageQuery, useActionMutation, createCrudHooks
│       ├── components/          # DataTable, QueryTable, FilterTabs, ReasonDialog, FormField, ConfirmDialog, trạng thái tải/lỗi/trống…
│       └── theme/tokens.css
└── admin/                       # @gymbase/web-admin
    └── src/
        ├── app/                 # ghép app: providers, router, navigation, layouts, trang lỗi
        ├── core/                # env, runtime (client API + phiên của app này), query client, nhãn tiếng Việt của enum
        └── features/<ten>/      # api/ hooks/ schemas/ components/ pages/ config/ lib/ types.ts index.ts
```

### 2.1. Các màn của trang quản trị

| Feature | Đường dẫn | Việc |
| --- | --- | --- |
| `auth` | `/dang-nhap` | Đăng nhập, ô nhập mã hai lớp |
| `tong-quan` | `/tong-quan` | Số liệu hệ thống, biểu đồ theo ngày hoặc tuần, việc cần xử lý trước |
| `tai-khoan` | `/tai-khoan`, `/tai-khoan/:id` | Danh sách, chi tiết, khóa, phiên đăng nhập, gói, gỡ hai lớp |
| `duyet-pt` | `/duyet-pt` | Duyệt, từ chối, thu hồi xác minh PT |
| `kiem-duyet` | `/kiem-duyet` | Ảnh, video cần xem và khiếu nại; `ChiTietTepDialog` dùng lại ở màn khác |
| `bao-cao` | `/bao-cao` | Báo cáo vi phạm |
| `bai-viet` | `/bai-viet` | Bài viết và bình luận: ẩn, hiện lại |
| `danh-muc` | `/danh-muc` | Mục tiêu, chuyên môn, trình độ, khu vực |
| `goi-dich-vu` | `/goi-dich-vu` | Gói, hạn mức, gán gói |
| `lo-trinh` | `/lo-trinh` | Theo dõi lộ trình, chỉ xem |
| `thong-bao` | `/thong-bao` | Gửi thông báo hàng loạt |
| `nhat-ky` | `/nhat-ky` | Nhật ký thao tác của Admin |
| `bao-mat` | `/bao-mat` | Bật, tắt đăng nhập hai lớp |
| `viec-cho` | (không có màn) | Số việc đang chờ cho menu và trang tổng quan |

API và quy tắc nghiệp vụ: [quan-tri.md](../api/quan-tri.md).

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

và trả `index.html` cho mọi đường dẫn không phải file (`try_files $uri /index.html`). Bản production đã làm sẵn các việc
này: `infrastructure/docker/Dockerfile.web` build trang quản trị thành image nginx, chạy ở tên miền `ADMIN_DOMAIN` trong
[deploy/production](../../deploy/production/README.md) (HSTS do nginx biên đặt).

## 5. Chạy

Cài đặt, cấu hình, lệnh và lỗi thường gặp: [chay-web.md](chay-web.md). Quy tắc code ngắn gọn: [apps/web/AGENTS.md](../../apps/web/AGENTS.md).

## 6. Thêm một màn CRUD

Backend có controller kế thừa `BaseCrudController` thì phía web chỉ cần:

1. `features/<ten>/types.ts`: kiểu DTO, input tạo và sửa.
2. `api/`: `createCrudApi<Dto, Create, Update>(apiClient, '/duong-dan')`.
3. `hooks/`: `createCrudHooks('<ten>', api)` cho `useList`, `useCreate`, `useUpdate`, `useRemove`.
4. `pages/`: `useListParams()` + `DataTable` (khai báo cột) + `Pagination`; form dùng `FormField` và `applyApiError`.
5. `index.ts` xuất trang; thêm **một dòng** vào `admin/src/app/navigation.ts` (menu và route cùng đọc từ đó).

Mẫu đầy đủ: `admin/src/features/tai-khoan`. Danh sách không phải CRUD (có tham số riêng, thao tác riêng): `fetchPage`,
`usePageQuery`, `QueryTable` và `useActionMutation`, mẫu ở `admin/src/features/bai-viet`.

- Enum của API: khai nhãn và màu bằng `taoBoNhan` (`core/nhan.ts`), hiện bằng `NhanBadge`. Dùng ở từ hai feature trở lên thì đặt
  trong `core/nhan-chung.ts`.
- Thao tác phải có lý do: `ReasonDialog`.
- Mọi thao tác ghi tự làm mới tổng quan, số việc chờ và nhật ký (`core/query-client.ts`).
- Màu theo khu: mỗi mục trong `navigation.ts` có một `tone` (`shared/src/lib/tone.ts`). `PageSection` và dòng menu gắn `data-tone`,
  mọi thành phần bên trong dùng màu `section` (`bg-section`, `text-section`) nên tự đổi theo khu. Thêm tông: sửa file HTML bảng màu,
  `tokens.css` và `TONES`; chữ trắng trên tông phải đạt tương phản 4,5:1.
- Biểu đồ: mỗi chỉ số một biểu đồ và một màu `chart-1..3`, luôn có bảng số liệu đi kèm (`tong-quan/components/bieu-do-cot.tsx`).

## 7. Thêm app user

Tạo `apps/web/user` như `admin` (`package.json` tên `@gymbase/web-user`, `vite.config.ts` cổng khác, ví dụ 5174), gọi
`createAuthRuntime({ apiBaseUrl, appId: 'user' })` và không truyền `canAccess`. Thêm origin của nó vào `Cors:AllowedOrigins`.
Kênh `/api/v1/web` hiện có auth, feed và API quản trị: các màn người dùng khác cần backend bổ sung endpoint trước.

## 8. Chưa làm

- Chế độ tối: token màu tối đã có trong `tokens.css`, chưa có nút bật.
- Vai trò quản trị chi tiết (ví dụ chỉ được duyệt PT): hiện mọi Admin có quyền như nhau.

## 9. Ảnh

`admin/src/assets/phong-tap.jpg` (màn đăng nhập, lời chào ở tổng quan): ảnh của Ivan S. trên Pexels, số 4164756, theo giấy phép Pexels.
