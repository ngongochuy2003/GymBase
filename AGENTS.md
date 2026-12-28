# GymBase

Monorepo: `apps/api` (ASP.NET Core 10, modular monolith BL/DL, MySQL 8.4), `apps/mobile` (Expo), `apps/web` (React SPA, Vite), `database/`, `docs/`.
Tài liệu và comment viết tiếng Việt có dấu. Commit `type(scope): mô tả` (mô tả tiếng Việt), tách theo phần;
`apps/mobile/package-lock.json` nằm ngoài commit. Tạo PR thì nhánh đích (base) là `develop`.

Backend: quy tắc ở [apps/api/AGENTS.md](apps/api/AGENTS.md). Mobile: chạy `pnpm mobile:check` trước khi báo xong. Web: quy tắc ở [apps/web/AGENTS.md](apps/web/AGENTS.md), chạy `pnpm web:check` trước khi báo xong.
Quy chuẩn giao diện (UI tokens): dùng NativeWind (`className`); chỗ không nhận class (icon, spinner, placeholder) lấy màu từ `useThemeColors()`. Mọi màu của mobile nằm ở `apps/mobile/src/shared/theme/palette.json` (class Tailwind và `palette.ts` đều sinh từ đó); màu chuẩn lấy từ `Tài liệu dự án/GymBase_Color_Palette.html`, đổi màu thì sửa file HTML rồi đồng bộ `palette.json`. Code mới không viết `StyleSheet`, không hardcode màu hex. Không tự ý đổi thuộc tính giao diện (màu, cỡ chữ, padding, bo góc, icon) khi không được yêu cầu riêng.
Code tạm (mock, bỏ qua một kiểm tra) luôn kèm `// TODO(CHỦ_ĐỀ): ...` ngay tại chỗ.

## Tài liệu: mở khi

| Khi bạn | Mở |
| --- | --- |
| Viết code tạm, mock, hoặc làm xong một chủ đề TODO | [docs/architecture/quy-uoc-todo.md](docs/architecture/quy-uoc-todo.md) |
| Cần biết một quy ước đã chốt chưa (Q1 đến Q9) | [docs/api/viec-con-lai-base.md](docs/api/viec-con-lai-base.md) |
| Làm mobile | [docs/onboarding/mobile-base.md](docs/onboarding/mobile-base.md) |
| Làm web (admin, phần dùng chung, thêm app user) | [docs/onboarding/web-base.md](docs/onboarding/web-base.md) |
| Chạy web quản trị, cấu hình, tạo tài khoản Admin | [docs/onboarding/chay-web.md](docs/onboarding/chay-web.md) |
| Sửa, dựng, triển khai trang pháp lý (chính sách, điều khoản, xóa tài khoản) | [docs/onboarding/trang-phap-ly.md](docs/onboarding/trang-phap-ly.md) |
| Chạy app mobile với backend, đăng nhập thử | [docs/onboarding/chay-mobile.md](docs/onboarding/chay-mobile.md) |
| Build AAB/APK, khóa ký, đưa lên Google Play | [docs/onboarding/build-android.md](docs/onboarding/build-android.md) |
| Làm thông báo, push, thiết lập Firebase (FCM) | [docs/onboarding/thong-bao-fcm.md](docs/onboarding/thong-bao-fcm.md) |
| Tìm lý do một quyết định kiến trúc | [docs/architecture/decisions.md](docs/architecture/decisions.md) |
