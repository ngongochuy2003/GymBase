# Chạy web quản trị

> **Ngày viết:** 26/12/2026 · **Trạng thái:** đã chạy theo hướng dẫn này trên Windows với API thật và MySQL 8.4

Từ máy mới đến lúc đăng nhập được vào trang quản trị. Kiến trúc và cách thêm màn: [web-base.md](web-base.md).

## 1. Cần có

| Công cụ | Phiên bản | Ghi chú |
| --- | --- | --- |
| Node | 24.13.0 (`.node-version`) | Node 20 **không chạy được** (React Router 8, Vitest 5). Dùng nvm: `nvm install 24.13.0` rồi `nvm use 24.13.0` |
| pnpm | 10.34.9 | `corepack enable` (đi kèm Node 24). Không bật được thì thay `pnpm` bằng `npx --yes pnpm@10.34.9` trong các lệnh dưới |
| Backend | cổng 5020 | Docker, hoặc .NET 10 SDK và MySQL 8.4 (bước 2) |

## 2. Chạy backend

Chọn một cách:

- **Docker** (không cần cài .NET, MySQL): theo [deploy/development/README.md](../../deploy/development/README.md).
- **Chạy tay**: theo [cach-chay-api.md](../api/cach-chay-api.md), mục "Chuẩn bị MySQL", rồi tại `apps/api`:
  `dotnet run --project src/Host/GymBase.API --launch-profile http`.

Mở `http://localhost:5020/health`, thấy `Healthy` là được.

## 3. Cài và chạy web

Tại thư mục gốc repo:

```sh
pnpm install --frozen-lockfile --filter "@gymbase/web-*"   # chỉ cài phần web; làm cả mobile thì chạy pnpm install
cp apps/web/admin/.env.example apps/web/admin/.env
pnpm web:admin                                             # http://localhost:5173
```

Trong VS Code: **Tasks: Run Task**, chọn `Dev: API + Mobile + Admin (LAN)` (API chạy tay, Expo và web).
Chỉ cần web thì chạy `pnpm web:admin`.

## 4. Tạo tài khoản Admin (một lần)

Máy dev: chạy seed, rồi đăng nhập bằng email và mật khẩu ghi ở đầu file [05-quan-tri.sql](../../database/seeds/05-quan-tri.sql):

```bash
mysql -u root -p gymbase < database/seeds/05-quan-tri.sql
```

Muốn các màn có sẵn dữ liệu để xem, chạy lần lượt `01` đến `06` trong [database/seeds](../../database/seeds/README.md) (`03` xóa mọi bài viết đang có).

**Không chạy seed trên production.** Ở đó, hoặc khi muốn dùng email riêng, đăng ký một tài khoản thường (PowerShell, thay thông tin của bạn):

```powershell
$body = @{ ho_ten = 'Quan tri'; email = '<email>'; mat_khau = '<mật-khẩu-từ-8-ký-tự>'; dong_y_dieu_khoan = $true } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri http://localhost:5020/api/v1/web/auth/register -Headers @{ Origin = 'http://localhost:5173' } -ContentType 'application/json' -Body $body
```

rồi cấp quyền trong DB:

```sql
UPDATE tai_khoan SET vai_tro = 'Admin' WHERE email = '<email>';
```

Mở `http://localhost:5173`, đăng nhập bằng email đó. Vào được màn **Tổng quan** là xong. Nên bật đăng nhập hai lớp ở mục **Bảo mật**
cuối menu; môi trường thật nên có ít nhất hai Admin để gỡ giúp nhau khi mất điện thoại.

## 5. Cấu hình

| Cấu hình | Ở đâu | Ghi chú |
| --- | --- | --- |
| `VITE_API_URL` | `apps/web/admin/.env` | Gốc của API, **không kèm** `/api/v1/web`. Bản build nhúng giá trị này lúc build, đổi thì phải build lại. Biến `VITE_*` là công khai: không đặt khóa |
| Cổng 5173 | `apps/web/admin/vite.config.ts` | Cố định. Đổi thì sửa cả `Cors:AllowedOrigins` |
| Origin được gọi API | `Cors:AllowedOrigins` trong `appsettings.Development.json` | Đã có `http://localhost:5173`. Môi trường thật: `Cors__AllowedOrigins__0` |
| CSP | `apps/web/shared/vite-csp-plugin.js`, khai báo nguồn ở `vite.config.ts` | Chỉ có ở bản build. Gọi thêm máy chủ khác thì thêm vào `connectSrc` |
| Màu | `apps/web/shared/src/theme/tokens.css` | Khớp `apps/mobile/src/shared/theme/palette.json` |

## 6. Lệnh

| Lệnh (tại gốc repo) | Việc làm |
| --- | --- |
| `pnpm web:admin` | Chạy dev |
| `pnpm web:check` | Lint, typecheck, test. **Chạy trước khi báo xong** |
| `pnpm --filter "@gymbase/web-*" format` | Định dạng code (CI kiểm tra bằng `format:check`) |
| `pnpm web:admin:build` | Build vào `apps/web/admin/dist` |
| `pnpm --filter @gymbase/web-admin preview --port 5173` | Xem bản build có CSP (tắt bản dev trước vì trùng cổng) |

## 7. Lỗi thường gặp

| Hiện tượng | Nguyên nhân / cách xử lý |
| --- | --- |
| Trang trắng, console báo `VITE_API_URL là bắt buộc…` | Chưa tạo `apps/web/admin/.env`; tạo rồi chạy lại `pnpm web:admin` |
| `Unsupported engine`, hoặc Vite, Vitest lỗi khi khởi động | Sai phiên bản Node; kiểm tra `node -v` |
| `pnpm` không được nhận ra | Chưa `corepack enable`, xem mục 1 |
| `Port 5173 is already in use` | Bản dev khác đang chạy; tắt nó |
| Đăng nhập báo lỗi máy chủ hoặc chờ lâu, `/health` không trả `Healthy` | MySQL chưa chạy; bật MySQL rồi thử lại, không cần khởi động lại API |
| Báo không kết nối được, console có lỗi CORS | API chưa chạy, sai `VITE_API_URL`, hoặc origin chưa có trong `Cors:AllowedOrigins` |
| "Tài khoản này không có quyền quản trị." | Tài khoản chưa có `vai_tro = 'Admin'`, xem mục 4 |
| Đăng nhập trả 403 "Nguồn gọi không được phép." | Origin của trang chưa có trong `Cors:AllowedOrigins` |
| Tải lại trang là phải đăng nhập lại | Trang và API khác site nên trình duyệt không gửi cookie; ở máy dev dùng `localhost` cho cả hai, không trộn với `127.0.0.1` |
| Trang tổng quan hoặc các màn mới báo lỗi máy chủ sau khi lấy code mới | Database chưa có bảng, cột mới; chạy lại migration ([cach-chay-api.md](../api/cach-chay-api.md)) rồi khởi động lại API |
| Menu mất nền, chữ trắng chìm vào nền trang sau khi lấy code mới | `tailwind-preset.js` đổi mà bản dev đang chạy vẫn giữ bản cũ; tắt rồi chạy lại `pnpm web:admin` |
| "Không tìm thấy dữ liệu" ở mọi màn mới sau khi lấy code mới | API đang chạy bản cũ; tắt rồi chạy lại |
| Màn Kiểm duyệt không hiện được ảnh, bấm Duyệt báo "Dịch vụ đang bận" | Kho tệp (MinIO, cổng 9000) chưa chạy |
| Đăng nhập trả 429 | Quá 20 lần mỗi phút; chờ một phút |
