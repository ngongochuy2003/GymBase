# GymBase Web

React SPA (Vite). Mỗi app là một package riêng, deploy độc lập và có màn đăng nhập riêng; phần dùng chung nằm ở `shared`.

| Thư mục | Package | Nội dung |
| --- | --- | --- |
| `admin/` | `@gymbase/web-admin` | Trang quản trị, chỉ vai trò `Admin` |
| `shared/` | `@gymbase/web-shared` | Hạ tầng và giao diện dùng chung cho mọi app web |
| `legal/` | `@gymbase/web-legal` | Trang pháp lý công khai (site tĩnh, hai ngôn ngữ): [trang-phap-ly.md](../../docs/onboarding/trang-phap-ly.md) |
| `user/` | `@gymbase/web-user` | Web cho người dùng, **chưa tạo**; tạo khi có màn đầu tiên |

Chạy lần đầu (Node, `.env`, tài khoản Admin): [docs/onboarding/chay-web.md](../../docs/onboarding/chay-web.md).

```sh
pnpm web:admin        # chạy app quản trị tại http://localhost:5173
pnpm web:check        # lint, typecheck, test của mọi package web
pnpm web:admin:build  # bản build production vào apps/web/admin/dist
```

Quy tắc code: [AGENTS.md](AGENTS.md). Kiến trúc, quy tắc phụ thuộc, bảo mật và cách thêm màn mới: [docs/onboarding/web-base.md](../../docs/onboarding/web-base.md).
