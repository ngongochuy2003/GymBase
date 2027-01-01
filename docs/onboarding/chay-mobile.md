# Chạy app mobile với backend

> **Ngày viết:** 13/11/2026 · **Trạng thái:** đã triển khai · **Đối chiếu code:** 932eb05 · **Cập nhật:** 27/12/2026

Hướng dẫn từ máy mới đến lúc đăng nhập được trong app. Chi tiết về API (route, lỗi thường gặp) ở
[cach-chay-api.md](../api/cach-chay-api.md); tổng quan mobile ở [apps/mobile/README.md](../../apps/mobile/README.md).

## Cần có

- Node 24.13.0 (hoặc 22.13 trở lên) và pnpm 10.34.9. Cài thư viện một lần ở thư mục gốc repo: `pnpm install`.
- .NET 10 SDK và MySQL 8.4 đang chạy.
- Docker, để chạy MinIO (lưu file tải lên) và LiveKit (gọi thoại, video).
- Android Studio với một Android Emulator (ví dụ Pixel 6a, API 35), hoặc Expo Go trên điện thoại thật cùng mạng Wi-Fi.

## 1. Chuẩn bị backend (làm một lần)

Chạy tại `apps/api`. Mỗi bước có giải thích đầy đủ ở [cach-chay-api.md](../api/cach-chay-api.md), mục "Chuẩn bị MySQL".

```bash
# 1. Connection string và khóa ký JWT nằm trong user-secrets, không ghi vào file.
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=localhost;Port=3306;Database=gymbase;User=root;Password=<mật-khẩu>" --project src/Host/GymBase.API

# 2. Tạo hoặc cập nhật bảng bằng migration (chạy lại mỗi khi có migration mới).
dotnet ef database update --project src/Data/GymBase.Persistence --startup-project src/Host/GymBase.API
```

Khóa ký JWT (`Jwt:SigningKey`) tạo theo bước 3 của cach-chay-api.md.

Chưa có script seed Admin. Đăng ký tài khoản thường trong app rồi cấp quyền trực tiếp trong DB. **Đăng nhập bằng email**:

```sql
UPDATE tai_khoan SET vai_tro = 'Admin' WHERE email = '<email-vừa-đăng-ký>';
```

Nếu DB cũ có tài khoản mẫu, migration `EmailLaDinhDanhDangNhap` đã cấp email dạng `<tên-đăng-nhập>@gymbase.local` cho các
tài khoản chưa có email. Tài khoản mẫu không có mật khẩu thật nên không đăng nhập được; dùng tài khoản Admin vừa tạo.

### MinIO và LiveKit (Docker)

API chạy tay trên máy, còn MinIO và LiveKit chạy bằng [compose dev](../../deploy/development/README.md). Tạo
`deploy/development/.env` từ `.env.example`: điền mật khẩu MySQL và `Jwt__SigningKey` (compose bắt buộc có, kể cả khi chỉ bật hai
dịch vụ này), rồi thêm:

```text
# MinIO nghe đúng cổng mà API chạy tay dùng (appsettings.json), mở cho điện thoại trong cùng mạng
MINIO_BIND=0.0.0.0
MINIO_PORT=9000
MINIO_CONSOLE_PORT=9001
# IP LAN của máy này (ip -4 addr hoặc ipconfig)
LIVEKIT_NODE_IP=<IP-máy-tính>
# LiveKit trong Docker gọi webhook về API chạy trên máy
LIVEKIT_WEBHOOK_URL=http://host.docker.internal:5020/webhooks/livekit
```

```bash
# Tại thư mục gốc repo. Container tự bật lại cùng Docker ở các lần sau.
docker compose -f deploy/development/compose.yml up -d minio livekit
```

Khai báo LiveKit cho API, chạy tại `apps/api` (khóa dev mặc định của compose):

```bash
dotnet user-secrets set "LiveKit:Url" "ws://<IP-máy-tính>:7880" --project src/Host/GymBase.API
dotnet user-secrets set "LiveKit:ApiKey" "devkey" --project src/Host/GymBase.API
dotnet user-secrets set "LiveKit:ApiSecret" "devsecret-chi-dung-khi-thu-o-may-dev-0123456789" --project src/Host/GymBase.API
```

App tải và xem file thẳng từ MinIO nên thiết bị phải với tới được địa chỉ API đưa ra. Emulator và điện thoại thật cần đặt thêm
`Storage:PublicServiceUrl` (web, iOS Simulator không cần):

```bash
# Tại apps/api. Emulator: http://10.0.2.2:9000; điện thoại thật: http://<IP-máy-tính>:9000
dotnet user-secrets set "Storage:PublicServiceUrl" "http://<IP-máy-tính>:9000" --project src/Host/GymBase.API
```

Đừng bật cùng lúc MinIO của `infrastructure/docker/docker-compose.minio.yml` (trùng cổng 9000). Đừng chạy `docker compose down -v`
trong `deploy/development`: lệnh đó xóa cả file đã tải lên.

### Khóa FCM cho backend (tùy chọn)

Bật FCM khi cần gửi thông báo đẩy hoặc nhận chuông cuộc gọi khi app đã tắt. Mặc định API chỉ ghi log (`LOG`).

1. Trong Firebase Console, vào **Project settings → Service accounts → Generate new private key**.
2. Lưu file JSON chứa khóa riêng **ngoài repo**, ví dụ ở `~/.config/gymbase/gymbase-fcm.json`. Không commit file này. File `apps/mobile/google-services.json` dùng riêng cho Android.
3. Tại `apps/api`, chạy hai lệnh sau với đường dẫn thực tế đến file khóa. API chỉ cần lưu đường dẫn trong user-secrets.

```bash
dotnet user-secrets set "ThongBao:Fcm:CredentialsPath" "$HOME/.config/gymbase/gymbase-fcm.json" --project src/Host/GymBase.API
dotnet user-secrets set "ThongBao:PushProvider" "FCM" --project src/Host/GymBase.API
```

Khởi động lại API ở môi trường Development. Nếu đường dẫn sai hoặc thiếu file, API sẽ không khởi động.
Xem mục 7 và 8 trong [hướng dẫn FCM](thong-bao-fcm.md) để cấu hình Android và gửi thông báo thử.

## 2. Cấu hình app

Tạo `apps/mobile/.env` từ `.env.example`:

```text
EXPO_PUBLIC_API_URL=http://10.0.2.2:5020
```

- `EXPO_PUBLIC_API_URL` là địa chỉ **host của API, không kèm** `/api/v1/mob`: app tự thêm tiền tố đó. Để thừa tiền tố
  thì mọi request bị 404.
- Địa chỉ theo nơi app chạy:

| App chạy trên | `EXPO_PUBLIC_API_URL` |
| --- | --- |
| Android Emulator | `http://10.0.2.2:5020` |
| Trình duyệt (Expo web), iOS Simulator | `http://localhost:5020` |
| Điện thoại thật | `http://<IP-máy-tính>:5020`, API phải nghe trên mọi địa chỉ mạng: chạy task **`Dev: API + Mobile + Admin (LAN)`** (xem mục "Điện thoại thật" của cach-chay-api.md) |

- `EXPO_PUBLIC_TERMS_URL` và `EXPO_PUBLIC_PRIVACY_URL` (không bắt buộc) là liên kết Điều khoản và Chính sách bảo mật ở màn đăng ký;
  để trống thì dùng URL giữ chỗ.
- Biến `EXPO_PUBLIC_*` được nhúng lúc build. Đổi `.env` xong phải chạy lại Expo với cache sạch (`pnpm --filter @gymbase/mobile start -c`), nếu không app vẫn dùng giá trị cũ.

### Đổi mạng (IP máy tính thay đổi)

Chạy task **`Dev: đổi IP LAN`** (hoặc `node scripts/set-lan-ip.mjs <IP>` tại thư mục gốc repo). Task ghi IP mới vào
`apps/mobile/.env`, `Storage:PublicServiceUrl`, `LiveKit:Url`, `LIVEKIT_NODE_IP` và tạo lại container `livekit` nếu đang chạy.
Sau đó chạy lại API và Expo với cache sạch. Task đặt địa chỉ cho **điện thoại thật**; dùng lại emulator thì đổi
`EXPO_PUBLIC_API_URL` về `http://10.0.2.2:5020`.

## 3. Chạy

Cách nhanh nhất trong VS Code: mở thư mục gốc repo, **Tasks: Run Task**, chọn **`Dev: API + Mobile + Admin (LAN)`**. Task build API rồi chạy
song song API (cổng 5020), Expo (cổng 8081) và web quản trị (cổng 5173).

Hoặc chạy bằng hai terminal:

```bash
# Terminal 1, tại apps/api
dotnet run --project src/Host/GymBase.API --launch-profile http

# Terminal 2, tại thư mục gốc repo
pnpm mobile:android      # emulator Android đã khởi động
# hoặc: pnpm mobile      # rồi nhấn a (Android), w (web) hoặc quét QR bằng Expo Go
```

Kiểm tra API trước: mở `http://localhost:5020/health`, thấy `Healthy` là API đã nối được MySQL.

## 4. Đăng nhập thử

1. Mở app, thấy màn chào mừng, bấm **Đăng nhập**.
2. Nhập email Admin và mật khẩu vừa đặt. Vào được **Trang chủ** (bảng tin) là thành công.
3. Bấm ảnh đại diện hoặc tab **Cá nhân**: có tên và email của tài khoản; **Đăng xuất** thu hồi phiên và về màn chào mừng.
4. Đóng hẳn app rồi mở lại: app khôi phục phiên, không hỏi đăng nhập.

## 5. Đăng ký tài khoản mới trong app

1. Ở màn chào mừng bấm **Đăng ký tài khoản**.
2. Nhập họ và tên, email, mật khẩu (tối thiểu 8 ký tự), xác nhận mật khẩu, tick đồng ý điều khoản. Số điện thoại di động Việt Nam (`0912 345 678`, `+84912345678`...) và mã giới thiệu để trống cũng được
   (chưa tính điểm).
3. Bấm **Đăng ký**: app chưa có phiên, chuyển về màn **Đăng nhập** với email điền sẵn và thông báo "Đăng ký thành công". Nhập mật
   khẩu rồi đăng nhập: lần đầu app hiện màn onboarding **Đăng nhập thành công**. **Bỏ qua, vào Trang chủ** vào thẳng bảng tin;
   **Thiết lập hồ sơ ngay** đi qua chọn vai trò, thông tin cá nhân và thông tin theo vai trò, lưu xong vào Trang chủ. Màn này hiện cho tới khi bấm một trong hai nút; sau đó các
   lần đăng nhập vào thẳng app.
4. Email đã dùng thì form báo "Email này đã được dùng" kèm nút **Đã có tài khoản? Đăng nhập**.

Đăng nhập Google cần bản dev build, xem mục 6.

## 6. Đăng nhập với Google (dev build, chỉ Android)

Nút **Đăng nhập với Google** dùng thư viện native nên **không chạy trong Expo Go**; app phải chạy từ một bản dev build. Trong Expo
Go nút chỉ báo "cần bản dev build". iOS chưa làm (`TODO(IOS)`).

**Làm một lần, trên Google Cloud Console** (ticket #15):

1. Tạo project, cấu hình màn hình đồng ý OAuth (OAuth consent screen).
2. Tạo OAuth client ID loại **Web application**. Giá trị này là `aud` của ID token và là client ID dùng cho cả app lẫn backend.
3. Tạo OAuth client ID loại **Android** với package name `com.gymbasestudio.gymbase` (đặt ở `apps/mobile/app.json`, phải trùng) và SHA-1 của
   keystore dev (bước dưới). Client ID Android không đưa vào code, nhưng phải tồn tại để Google chấp nhận app.

**Tạo dev build và lấy SHA-1.** Cần JDK 17 và Android SDK (đã có nếu chạy được emulator):

```bash
# Tại thư mục gốc repo. Lần đầu sinh thư mục native apps/mobile/android (không commit), build rồi cài lên emulator.
pnpm mobile:android:dev
```

```powershell
# SHA-1 của keystore debug, dán vào client ID Android ở bước 3:
keytool -list -v -keystore apps\mobile\android\app\debug.keystore -alias androiddebugkey -storepass android -keypass android
```

**Khai báo client ID** (cùng một Web client ID cho cả hai nơi):

```bash
# Backend, tại apps/api
dotnet user-secrets set "Google:ClientIds:0" "<web-client-id>.apps.googleusercontent.com" --project src/Host/GymBase.API
```

```text
# apps/mobile/.env
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=<web-client-id>.apps.googleusercontent.com
```

Sau khi sửa `.env`, build lại hoặc chạy Metro với `-c`. Từ đó mở app dev build (không phải Expo Go), chạy API (task `Dev: API + Mobile + Admin (LAN)`)
và bấm **Đăng nhập với Google**: lần đầu app hiện màn onboarding, sau khi bấm một nút thì các lần sau vào thẳng app. Google báo `DEVELOPER_ERROR`
thường do package name hoặc SHA-1 của client ID Android không khớp bản build.

Email Google trùng email của tài khoản đã đăng ký bằng mật khẩu thì app báo "Email này đã đăng ký bằng mật khẩu"; việc liên kết
Google vào tài khoản có sẵn từ màn Cá nhân chưa làm.

## 7. Gọi thoại, video (dev client, máy thật)

Gọi dùng WebRTC (LiveKit) và màn gọi đến của hệ điều hành nên **không chạy trong Expo Go**; app phải chạy từ dev client đã prebuild lại sau khi thêm các thư viện gọi (ticket #76). Thiết kế và lý do chọn thư viện ở [nhan-tin-goi-dien.md](../architecture/nhan-tin-goi-dien.md), mục 2.17.

```bash
# Tại apps/mobile. Cần apps/mobile/google-services.json (FCM, xem thong-bao-fcm.md mục 7) để nhận chuông khi tắt app.
pnpm install
npx expo prebuild --platform android      # áp config plugin LiveKit, WebRTC, expo-callkit-telecom; thư mục android/ không commit
pnpm mobile:android                       # build và cài dev client lên máy hoặc emulator
```

- **Backend:** đặt `LiveKit:Url` là địa chỉ máy thật tới được (ví dụ `ws://192.168.1.13:7880`), cùng `LiveKit:ApiKey`, `LiveKit:ApiSecret` (mục 1, "MinIO và LiveKit"). API phải nghe trên `0.0.0.0` (task `Dev: API + Mobile + Admin (LAN)`) để nhận webhook từ LiveKit. Để nhận chuông khi tắt app, xem phần [Khóa FCM cho backend](#khóa-fcm-cho-backend-tùy-chọn) ở mục 1. Nếu chưa bật FCM, app chỉ đổ chuông khi đang mở (qua SignalR).
- **Thử:** hai máy, hai tài khoản đã là bạn bè và đã nhắn tin được. Mở khung chat, bấm biểu tượng điện thoại hoặc camera ở đầu màn. Máy kia thấy màn gọi đến của hệ điều hành, kể cả khi đã vuốt tắt app. Cho phép micro, camera khi được hỏi.
- **Emulator:** gọi thoại thử được (micro ảo); video cần camera ảo. Âm thanh, chuông khi tắt app và đổi mạng nên thử trên máy thật.
- iOS: chưa làm (cần VoIP push và Apple Developer).

## Lỗi thường gặp

| Hiện tượng | Nguyên nhân / cách xử lý |
| --- | --- |
| App báo "Không thể kết nối. Kiểm tra mạng và thử lại." | API chưa chạy, sai `EXPO_PUBLIC_API_URL`, hoặc (điện thoại thật) khác mạng / API chưa nghe trên `0.0.0.0` |
| Đăng nhập báo 404 | `EXPO_PUBLIC_API_URL` còn kèm `/api/v1/mob`, hoặc chưa chạy lại Expo với `-c` sau khi sửa `.env` |
| "Email hoặc mật khẩu không đúng." với đúng thông tin | Tài khoản chưa có email (DB chưa chạy migration), hoặc sai email; kiểm tra bản ghi trong bảng `tai_khoan` |
| Đúng mật khẩu mà vẫn báo sai sau nhiều lần thử | Đăng nhập sai từ lần thứ 5 bị khóa tạm 1 đến 15 phút (vẫn báo email hoặc mật khẩu không đúng); chờ rồi thử lại. Quá 20 lần gọi mỗi phút theo IP thì trả 429 |
| App báo `EXPO_PUBLIC_API_URL là bắt buộc` khi mở | Chưa tạo `apps/mobile/.env` |
| Đăng ký báo email đã dùng nhưng bạn chưa từng đăng ký | Email đó đã có trong DB (tài khoản mẫu hoặc Admin); dùng email khác |
| Bấm gọi không có gì xảy ra, hoặc app báo thiếu module native | Đang chạy Expo Go hoặc dev client cũ chưa prebuild lại sau khi thêm thư viện gọi (mục 7) |
| Nút Google báo "cần bản dev build" | Đang chạy trong Expo Go; build và mở bản dev build (mục 6) |
| Nút Google báo "chưa được cấu hình" | Thiếu `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` trong `.env` (build lại hoặc chạy Metro với `-c`) |
| Tải ảnh, video lên hoặc xem file bị lỗi | MinIO chưa chạy, hoặc `Storage:PublicServiceUrl` sai với thiết bị hay còn IP cũ (mục 1 và "Đổi mạng") |
| `/health` trả `Unhealthy` | MySQL chưa chạy, sai connection string, hoặc chưa chạy `dotnet ef database update` |
