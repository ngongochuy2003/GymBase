# Cách chạy API cho web và mobile

Backend chỉ có **một host**: `GymBase.API` (`apps/api/src/Host/GymBase.API`), nghe ở cổng
**5020** (profile `http`). Web và mobile dùng chung host, khác nhau ở **tiền tố route**, do
`ChannelRouteConvention` (`GymBase.Base.Hosting`) gắn theo thư mục của controller:

| Kênh | Controller đặt ở | Tiền tố | Ví dụ |
| --- | --- | --- | --- |
| Web (trang quản trị) | `Controllers/` | `/api/v1/web` | `GET http://localhost:5020/api/v1/web/users` |
| Mobile | `Mob/Controllers/` | `/api/v1/mob` | `GET http://localhost:5020/api/v1/mob/users` |

Gọi thiếu tiền tố hoặc sai tiền tố sẽ nhận **404**. `/health` và `/openapi/v1.json` không có tiền tố.

## Chuẩn bị MySQL (làm một lần)

API cần MySQL mới khởi động được. Dự án chốt MySQL 8.4 LTS. Chạy các lệnh sau tại `apps/api`.

1. Đặt connection string vào user-secrets (không ghi vào `appsettings.json`), thay thông tin của bạn:

   ```bash
   dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=localhost;Port=3306;Database=gymbase;User=root;Password=<mật-khẩu>" --project src/Host/GymBase.API
   ```

2. Tạo database và bảng bằng migration:

   ```bash
   dotnet ef database update --project src/Data/GymBase.Persistence --startup-project src/Host/GymBase.API
   ```

   Database dev tạo từ các migration cũ (`InitialCreate`, `AddPhienDangNhap`, `AddSystemLog`, `ChangeGuidToVarchar36`)
   không cập nhật tiếp được, vì các migration đó đã được thay bằng `InitialBase` và `AddBizTables`. Xóa database đó
   (`dotnet ef database drop`) rồi tạo lại.

3. Tạo khóa ký JWT (chuỗi ngẫu nhiên, mỗi môi trường một khóa, không dùng chung):

   ```powershell
   $bytes = New-Object byte[] 48; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
   dotnet user-secrets set "Jwt:SigningKey" ([Convert]::ToBase64String($bytes)) --project src/Host/GymBase.API
   ```

4. Chưa có cơ chế tạo tài khoản Admin tự động. Đăng ký một tài khoản thường rồi cấp quyền trực tiếp trong DB:

   ```sql
   UPDATE tai_khoan SET vai_tro = 'Admin' WHERE email = '<email-vừa-đăng-ký>';
   ```

   Endpoint quản lý người dùng chỉ dành cho Admin, nên bước đầu tiên phải làm bằng SQL. Đăng ký công khai ở
   `POST /auth/register` (xem [xac-thuc.md](xac-thuc.md)).

5. Đăng nhập Google (tùy chọn, khi làm app nối Google): khai báo client ID, một hoặc nhiều giá trị. Chưa khai báo thì
   `POST /auth/google` luôn trả 401 `AUTH_GOOGLE_TOKEN_INVALID`:

   ```bash
   dotnet user-secrets set "Google:ClientIds:0" "<client-id-web>.apps.googleusercontent.com" --project src/Host/GymBase.API
   ```

Môi trường thật đặt khóa ký bằng biến `Jwt__SigningKey` và client ID Google bằng `Google__ClientIds__0`. Đổi khóa thì mọi access token cũ hết hiệu lực ngay.

Khi đổi entity, tạo migration mới (đặt tên rõ theo nội dung thay đổi) rồi lặp lại bước 2:

```bash
dotnet ef migrations add <TenThayDoi> --project src/Data/GymBase.Persistence --startup-project src/Host/GymBase.API
```

## Chạy bằng Docker (thay cho MySQL cài sẵn và `dotnet run`)

Một lệnh dựng MySQL 8.4, áp migration và chạy API, không cần cài .NET hay MySQL trên máy: xem
[deploy/development/README.md](../../deploy/development/README.md). Môi trường thật tách riêng ở
[deploy/production/README.md](../../deploy/production/README.md).

## 1. Chạy bằng Visual Studio

1. Mở `apps/api/GymBase.slnx`.
2. Chuột phải vào `GymBase.API` (thư mục `src/Host`), chọn **Set as Startup Project**.
3. Chọn profile **http** ở nút Run, rồi nhấn F5.

## 2. Chạy bằng VS Code (task)

Mở **thư mục gốc repo** (`GymBase`) trong VS Code. Các task khai báo ở `.vscode/tasks.json`.
Nhấn `Ctrl+Shift+P`, chọn **Tasks: Run Task**, rồi chọn task. `API: chạy`, `API: test`, `Mobile: chạy Expo` và `Mobile: kiểm tra` đang ẩn
khỏi menu (`"hide": true`); xóa dòng đó trong `tasks.json` nếu muốn thấy lại:

| Task | Việc làm |
| --- | --- |
| `API: chạy` | Build rồi chạy `GymBase.API` (5020) |
| `API: chạy cho điện thoại thật (LAN)` | Như trên nhưng nghe trên mọi địa chỉ mạng (xem mục 5) |
| `API: build` | Build solution. Phím tắt `Ctrl+Shift+B` |
| `API: test` | Chạy toàn bộ test (Unit, Integration, Architecture) |
| **`Dev: API + Expo`** | Build API, rồi chạy song song `GymBase.API` (5020) và Expo (8081). Dùng khi làm app mobile |
| **`Dev: API + Expo (LAN)`** | Như `Dev: API + Expo` nhưng API nghe `0.0.0.0:5020`, dùng cho điện thoại thật (mục 5). Chỉ bật khi cần, vì mọi máy cùng mạng gọi được API |
| `Dev: đổi IP LAN` | Hỏi IP rồi ghi `apps/mobile/.env`, user-secret `Storage:PublicServiceUrl` (MinIO), user-secret `LiveKit:Url` và `LIVEKIT_NODE_IP` trong `deploy/development/.env` (tạo lại container `livekit` nếu đang chạy). Dùng khi chuyển mạng, sau đó chạy lại API và Expo (xóa cache) |
| `Mobile: chạy Expo` | `pnpm mobile`. Trong terminal của task nhấn `a` (Android), `w` (web), `r` (reload) |
| `Mobile: chạy Expo (xóa cache)` | Như trên kèm `-c`, dùng khi app hiển thị code cũ hoặc lỗi bundle lạ |
| `Mobile: kiểm tra (lint + typecheck + test)` | `pnpm mobile:check` |
| **`Dev: API + Web admin`** | Build API, rồi chạy song song `GymBase.API` (5020) và web quản trị (5173). Dùng khi làm web |
| `Web: chạy admin` | `pnpm web:admin`, chỉ chạy web (API chạy bằng cách khác, ví dụ Docker) |
| `Web: kiểm tra (lint + typecheck + test)` | `pnpm web:check` |

App mobile cần `apps/mobile/.env` trỏ tới API (xem mục 5 và [chay-mobile.md](../onboarding/chay-mobile.md)). Muốn dừng API thì bấm vào terminal của task rồi nhấn Ctrl+C,

hoặc chạy **Tasks: Terminate Task**.

## 3. Chạy bằng dòng lệnh

Tại `apps/api`:

```bash
dotnet run --project src/Host/GymBase.API --launch-profile http
```

Dừng bằng Ctrl+C.

## 4. Kiểm tra đã chạy

- Mở `http://localhost:5020/health`, thấy `Healthy` là API đã kết nối được MySQL.
- **Postman:** **Import** URL `http://localhost:5020/openapi/v1.json` để tạo collection tự động.
  Trang OpenAPI chỉ có ở môi trường Development. Gọi `POST /api/v1/web/auth/login` trước để lấy `access_token` (thêm header `Origin: http://localhost:5173`, thiếu thì 403),
  rồi gắn vào các request khác (Auth chọn **Bearer**). Các endpoint xác thực giới hạn 20 lần mỗi phút theo IP,
  vượt thì trả 429; chờ một phút rồi thử lại.

## 5. Cho app mobile gọi được API

Cấu hình `apps/mobile/.env` (xem `.env.example`). `EXPO_PUBLIC_API_URL` là địa chỉ **host của API, không kèm** tiền tố
`/api/v1/mob` (app tự thêm). App luôn gọi API thật.
Hướng dẫn từng bước từ đầu: [chay-mobile.md](../onboarding/chay-mobile.md).

```text
EXPO_PUBLIC_API_URL=<địa chỉ ở bảng dưới>
```

| App chạy trên | `EXPO_PUBLIC_API_URL` | Cách chạy API |
| --- | --- | --- |
| Trình duyệt (Expo web), iOS Simulator | `http://localhost:5020` | Như mục 1–3 |
| Android Emulator | `http://10.0.2.2:5020` | Như mục 1–3 |
| Điện thoại thật | `http://<IP-máy-tính>:5020` | Phải lắng nghe trên mọi địa chỉ mạng, xem bên dưới |

`10.0.2.2` là địa chỉ mà Android Emulator dùng để trỏ về máy tính chạy nó.

**Điện thoại thật:** mặc định API chỉ nghe ở `localhost`, nên điện thoại không gọi tới được.

1. Chạy API cho nghe trên mọi địa chỉ mạng (hoặc dùng task `API: chạy cho điện thoại thật (LAN)`):

   ```bash
   dotnet run --project src/Host/GymBase.API --launch-profile http --urls "http://0.0.0.0:5020"
   ```

2. Lấy IP của máy tính bằng lệnh `ipconfig`. Dùng dòng **IPv4 Address** của card Wi-Fi
   hoặc Ethernet đang dùng. Đừng dùng IP của card `vEthernet (WSL)` hay `Hyper-V`.
3. Điện thoại và máy tính phải dùng **chung một mạng Wi-Fi**.
4. Lần đầu chạy, nếu Windows Firewall hỏi thì cho phép `dotnet` truy cập mạng **Private**.
5. Thử mở `http://<IP-máy-tính>:5020/health` bằng trình duyệt trên điện thoại.

Đang phát triển với Expo Go thì gọi `http://` được. Bản build phát hành cần API chạy HTTPS.

## 6. Cho trang web gọi được API

- Gọi qua Postman hoặc curl không cần cấu hình gì thêm.
- Trang web chạy trong trình duyệt phải có origin nằm trong cấu hình `Cors:AllowedOrigins`. Khi dev,
  `appsettings.Development.json` đã có `http://localhost:5173` (web quản trị), `http://localhost:8081` (Expo web) và `http://localhost:3000`.
- Chạy trang quản trị: [chay-web.md](../onboarding/chay-web.md).
- Môi trường thật đặt bằng biến môi trường, mỗi origin một biến: `Cors__AllowedOrigins__0`,
  `Cors__AllowedOrigins__1`… Không khai báo thì trình duyệt không gọi được từ origin khác.
- Không dùng `*`: API sẽ báo lỗi ngay khi khởi động.

## 7. Lỗi thường gặp

| Hiện tượng | Nguyên nhân / cách xử lý |
| --- | --- |
| API báo `Chưa cấu hình ConnectionStrings:DefaultConnection` khi khởi động | Chưa đặt user-secrets, xem phần Chuẩn bị MySQL. User-secrets chỉ được đọc ở môi trường Development |
| API báo `Chưa cấu hình Jwt:SigningKey` khi khởi động | Chưa tạo khóa ký, xem phần Chuẩn bị MySQL bước 3 |
| Mọi request trả 401, kể cả sai đường dẫn | Chưa gửi token. Đăng nhập qua `POST /auth/login` rồi gửi header `Authorization: Bearer <access_token>` |
| Gọi `/users` trả 403 | API này chỉ dành cho `Admin` |
| Gọi `/api/v1/web/auth/...` trả 403 "Nguồn gọi không được phép." | Thiếu header `Origin`, hoặc origin chưa có trong `Cors:AllowedOrigins` |
| Đăng nhập trả 429 | Vượt 20 lần gọi mỗi phút, chờ một phút |
| `/health` trả `Unhealthy` | MySQL chưa chạy, sai thông tin kết nối, hoặc chưa tạo database |
| Mỗi kết nối MySQL chậm khoảng 2 giây (Windows) | `localhost` thử IPv6 trước trong khi MySQL chỉ nghe IPv4. Đặt `Server=127.0.0.1` trong connection string |
| 404 khi gọi API | Thiếu hoặc sai tiền tố `/api/v1/web`, `/api/v1/mob` |
| `address already in use` / cổng 5020 bị chiếm | API đang chạy ở cửa sổ khác. Tắt cửa sổ đó, hoặc tìm và dừng tiến trình `GymBase.API` |
| Điện thoại không kết nối được | Chưa chạy với `--urls http://0.0.0.0:5020`, sai IP, khác mạng Wi-Fi, hoặc bị firewall chặn |
| Lỗi chứng chỉ khi gọi `https://localhost:7016` | Chạy `dotnet dev-certs https --trust` một lần, hoặc dùng profile `http` |
| `A project with an Output Type of Class Library cannot be started directly` | Startup project đang là class library. Chọn `GymBase.API` |
