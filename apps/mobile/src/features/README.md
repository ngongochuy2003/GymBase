# Ranh giới feature

`auth` là màn chào mừng và đăng nhập; `profile` chứa trang cá nhân và các bước thiết lập hồ sơ; `cai-dat` chứa màn Menu (tab Cá nhân) và các màn cài đặt.

`feed/config` và `composer/config` chỉ chứa cấu hình giao diện tĩnh (nhãn bộ lọc, chủ đề, hành động). Dữ liệu nghiệp vụ đi qua repository API, không có bộ dữ liệu mẫu ở runtime.

## Thêm section/chức năng vào màn hình

1. Component nhận props có kiểu rõ ràng.
2. Đăng ký bằng `registerSection('type', Component)`.
3. Thêm `{ id, type, props }` vào cấu hình màn hình.

Mọi màu nằm ở `shared/theme/palette.json`: giao diện dùng qua `className`, prop không nhận class dùng `useThemeColors()`. Icon ở `shared/icons`. Route chỉ gọi public exports của feature. Dùng alias `@/` cho import liên tầng; không import vòng hoặc deep-import feature khác.

Mẫu feature mới:

```text
features/<feature>/
  api/          # Repository HTTP
  components/   # UI riêng
  hooks/        # Query/mutation và query keys
  schemas/      # Validation
  screens/      # Compose UI và hooks
  index.ts      # Public exports
```
