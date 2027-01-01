# Build bản phát hành Android (AAB, APK)

Dựng tệp `.aab` để đưa lên Google Play và `.apk` để cài thẳng lên máy thử. Làm trên máy cá nhân hoặc máy CI đều theo các
bước dưới đây. Bản iOS (IPA) chưa có ở tài liệu này.

Một lệnh làm hết: `pnpm mobile:build:android -- --apk` (script `apps/mobile/scripts/build-android.mjs`). Mục 1 đến 3 chỉ
làm một lần cho mỗi máy.

## 1. Cần có

| Thứ | Phiên bản | Ghi chú |
| --- | --- | --- |
| Node | 24.13 (`.nvmrc`) | `pnpm install` tại gốc repo trước khi build |
| JDK | 17 | Đặt `JAVA_HOME` trỏ vào JDK 17; JDK 21 chưa được React Native 0.88 hỗ trợ chính thức |
| Android SDK | xem mục 2 | Khoảng 3 GB; thêm khoảng 10 GB cho thư mục build và cache Gradle |
| Khóa ký (upload key) | xem mục 3 | Không có thì Google Play từ chối |

Không cần Android Studio, không cần tài khoản Expo (không dùng EAS).

## 2. Cài Android SDK bằng dòng lệnh

Phiên bản phải khớp React Native đang dùng (`node_modules/react-native/gradle/libs.versions.toml`): hiện là `compileSdk 37`,
`buildTools 37.0.0`, `ndk 27.1.12297006`, `targetSdk 36`. Nâng React Native hay Expo thì xem lại ba số này.

1. Tải "Command line tools only" tại <https://developer.android.com/studio#command-line-tools-only>, giải nén sao cho có
   thư mục `<SDK>/cmdline-tools/latest/bin`. `<SDK>` thường là `%LOCALAPPDATA%\Android\Sdk` (Windows) hoặc
   `~/Android/Sdk` (Linux).
2. Đặt biến môi trường `ANDROID_HOME=<SDK>`. Không đặt thì script tự tìm ở vị trí mặc định của từng hệ điều hành.
3. Chấp nhận giấy phép và cài gói:

```bash
cd <SDK>/cmdline-tools/latest/bin
./sdkmanager --licenses
./sdkmanager --install "platform-tools" "build-tools/37.0.0" "platforms/android-37.0" "ndk/27.1.12297006" "cmake/3.22.1"
```

Bản `sdkmanager` cũ nhận tên gói có dấu chấm phẩy (`"build-tools;37.0.0"`); bản từ 2026 nhận dấu gạch chéo như trên.

## 3. Khóa ký (upload key)

Google Play dùng hai khóa: **upload key** do mình giữ để ký tệp tải lên, và **app signing key** do Google giữ để ký bản
phát cho người dùng (Play App Signing). Mất upload key thì xin Google cấp lại được; lộ thì người khác tải được bản giả
lên, nên **không commit, không gửi qua chat**.

Tạo một lần (đặt ngoài repo):

```bash
keytool -genkeypair -v -storetype PKCS12 -keystore gymbase-upload.keystore -alias gymbase-upload \
  -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=GymBase Studio, O=GymBase Studio, C=VN"
```

Khai bốn thuộc tính Gradle, **một trong hai cách**:

| Nơi dùng | Cách khai |
| --- | --- |
| Máy cá nhân | Thêm vào `~/.gradle/gradle.properties` (Windows: `%USERPROFILE%\.gradle\gradle.properties`) |
| CI | Biến môi trường `ORG_GRADLE_PROJECT_<tên thuộc tính>` lấy từ kho bí mật của CI |

```properties
GYMBASE_UPLOAD_STORE_FILE=C:/Users/<tên>/.gymbase-keys/gymbase-upload.keystore
GYMBASE_UPLOAD_STORE_PASSWORD=<mật khẩu keystore>
GYMBASE_UPLOAD_KEY_ALIAS=gymbase-upload
GYMBASE_UPLOAD_KEY_PASSWORD=<mật khẩu khóa, PKCS12 thì trùng mật khẩu keystore>
```

Thư mục `apps/mobile/android/` sinh lại ở mỗi lần build nên cấu hình ký không sửa tay trong đó: plugin
`apps/mobile/plugins/with-release-signing.js` tự chèn vào `build.gradle`. Thiếu bốn thuộc tính thì bản release ký bằng
debug keystore, và script dừng lại trừ khi thêm `--allow-debug-signing`.

Sao lưu tệp keystore và mật khẩu ở nơi an toàn (trình quản lý mật khẩu của nhóm). Lấy SHA-1 để khai với Google Sign-In:
`keytool -list -v -keystore gymbase-upload.keystore -alias gymbase-upload`.

## 4. Cấu hình bản phát hành

Tạo `apps/mobile/.env.production` từ `.env.production.example` (tệp này không commit). Biến `EXPO_PUBLIC_*` được nhúng
vào app lúc build, **đổi giá trị là phải build lại**.

| Biến | Bắt buộc | Ghi chú |
| --- | --- | --- |
| `EXPO_PUBLIC_API_URL` | Có | Địa chỉ backend, không kèm `/api/v1/mob`. Bản lên Google Play phải là `https://` |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Không | Thiếu thì nút "Đăng nhập với Google" báo chưa cấu hình ([dang-nhap-google.md](../auth/dang-nhap-google.md)) |
| `EXPO_PUBLIC_TERMS_URL`, `EXPO_PUBLIC_PRIVACY_URL` | Không | Trang pháp lý đã triển khai ([trang-phap-ly.md](trang-phap-ly.md)); thiếu thì app mở URL giữ chỗ |

Đặt `apps/mobile/google-services.json` của package `com.gymbasestudio.gymbase` (tải từ Firebase console,
[thong-bao-fcm.md](thong-bao-fcm.md), mục 7). Thiếu tệp này thì app không nhận được thông báo đẩy nên script dừng lại; chỉ để
thử thì thêm `--allow-no-push`.

**Thử trong mạng nội bộ (chưa có máy chủ thật):** đặt `EXPO_PUBLIC_API_URL=http://<IP-máy-tính>:5020`. Khi địa chỉ là
`http://`, bản build tự bật HTTP không mã hóa (plugin `with-cleartext-traffic.js`); địa chỉ `https://` thì không bật.
Bản này chỉ chạy được khi điện thoại cùng mạng với máy chạy backend, và backend phải chạy theo
[chay-mobile.md](chay-mobile.md) (API nghe trên mọi địa chỉ mạng, MinIO, `Storage:PublicServiceUrl`). Không đưa bản này
lên kênh production của Google Play.

**Địa chỉ backend nằm cứng trong tệp đã build.** Đem APK sang nơi khác, hoặc backend chạy ở máy có IP khác, thì app
không kết nối được: phải sửa `EXPO_PUBLIC_API_URL` rồi build lại. Muốn build một lần dùng mọi nơi thì backend cần một
địa chỉ cố định (tên miền, `https://`).

## 5. Build

```bash
# Tại gốc repo
pnpm install
pnpm mobile:build:android -- --apk
```

| Cờ | Việc làm |
| --- | --- |
| (không cờ) | Chỉ dựng AAB |
| `--apk` | Dựng thêm APK để cài thẳng lên máy thử (AAB không cài trực tiếp được) |
| `--skip-prebuild` | Dùng lại thư mục `android/` đã sinh; chỉ dùng khi không đổi `app.json`, plugin hay thư viện native |
| `--allow-debug-signing` | Cho phép build khi chưa có khóa ký; bản này không đưa lên Google Play được |
| `--allow-no-push` | Cho phép build khi thiếu `google-services.json`; bản này không có thông báo đẩy, đừng phát cho người dùng |

Script làm lần lượt: đọc `.env.production`, kiểm tra `google-services.json`, SDK và khóa ký, `expo prebuild --platform android --clean`,
`gradlew bundleRelease assembleRelease`, rồi chép kết quả vào `apps/mobile/release/`:

```text
apps/mobile/release/gymbase-<version>-<versionCode>.aab
apps/mobile/release/gymbase-<version>-<versionCode>.apk
```

Lần đầu mất 20 đến 40 phút (tải Gradle, biên dịch mã C++ cho bốn kiến trúc máy); build lại từ đầu trên máy đã có sẵn
Gradle khoảng 12 phút. Kết quả tham khảo: AAB khoảng 105 MB, APK khoảng 170 MB (APK chứa cả bốn kiến trúc, bản người dùng
tải từ Google Play nhỏ hơn nhiều).

Mã C++ được biên dịch trong thư mục `.cxx` ở gốc repo (không commit) thay vì `apps/mobile/android/app/.cxx`, để
đường dẫn đủ ngắn trên Windows (plugin `with-cmake-path-limit.js`). Cần đặt chỗ khác thì thêm
`gymbase.cxxBuildDir=<đường dẫn ngắn>` vào `~/.gradle/gradle.properties`.

## 6. Tăng phiên bản

Sửa trong `apps/mobile/app.json`:

| Trường | Khi nào tăng |
| --- | --- |
| `expo.android.versionCode` | **Mỗi lần** tải một tệp lên Google Play (số nguyên, chỉ tăng). Trùng số là bị từ chối |
| `expo.version` | Khi phát hành bản mới cho người dùng (hiện trên cửa hàng) |

## 7. Thử trước khi tải lên

```bash
# Cài APK lên điện thoại đã bật gỡ lỗi USB hoặc lên máy ảo
<SDK>/platform-tools/adb install -r apps/mobile/release/gymbase-<version>-<versionCode>.apk
```

Không có điện thoại thì dùng máy ảo (máy cần bật ảo hóa, trên Windows là Windows Hypervisor Platform):

```bash
sdkmanager "emulator" "system-images/android-36/google_apis/x86_64"
avdmanager create avd -n gymbase_test -k "system-images/android-36/google_apis/x86_64" -d pixel_7
<SDK>/emulator/emulator -avd gymbase_test
```

Khi `adb devices` hiện nhiều thiết bị, mọi lệnh phải kèm `-s <tên thiết bị>` (máy ảo thường là `emulator-5554`),
nếu không adb báo `more than one device/emulator`. Xem lỗi lúc chạy: `adb -s emulator-5554 logcat -s ReactNativeJS AndroidRuntime:E`.

Danh sách thử tối thiểu: mở app không văng, đăng ký và đăng nhập, bảng tin tải được bài, đăng bài có ảnh, nhắn tin, mở hồ
sơ, đăng xuất rồi đăng nhập lại.

## 8. Đưa lên Google Play Console

1. Play Console > app `com.gymbasestudio.gymbase` > **Kiểm thử > Kiểm thử nội bộ** > Tạo bản phát hành > tải tệp `.aab`.
2. Lần đầu, Play Console hỏi về Play App Signing: chọn để Google quản lý khóa ký ứng dụng.
3. Lấy SHA-1 của **App signing key** (Thiết lập > Tính toàn vẹn của ứng dụng) khai thêm cho Google Sign-In, vì bản tải từ
   Play do Google ký lại.
4. Trước khi lên kênh production, khai trong Play Console: chính sách quyền riêng tư, An toàn dữ liệu (kèm URL xóa tài
   khoản), tiêu chuẩn an toàn trẻ em, và lý do dùng các quyền `USE_FULL_SCREEN_INTENT`, `SYSTEM_ALERT_WINDOW`, `SCHEDULE_EXACT_ALARM`,
   dịch vụ nền loại `phoneCall`, `microphone`, `camera` (đều phục vụ gọi thoại, gọi video). URL lấy ở
   [trang-phap-ly.md](trang-phap-ly.md).

## 9. Lỗi thường gặp

| Hiện tượng | Nguyên nhân và cách xử lý |
| --- | --- |
| `this and base files have different roots: D:\... and C:\...` ở bước `generateCodegenSchemaFromJavaScript` | Repo mở qua junction hoặc symlink sang ổ khác. Script đã tự chạy từ đường dẫn thật; nếu gọi `gradlew` tay thì `cd` vào đường dẫn thật trước |
| `'gradlew.bat' is not recognized` | Gọi `gradlew.bat` trên Windows phải kèm đường dẫn (`.\gradlew.bat`) |
| `ninja: error: Stat(...): Filename longer than 260 characters` | Đường dẫn tệp C++ vượt giới hạn của Windows. Plugin `with-cmake-path-limit.js` đã xử lý (`expo.android.cmakeObjectPathMax=0` và chuyển thư mục `.cxx` ra gốc repo). Vẫn gặp thì repo nằm quá sâu: chuyển repo lên đường dẫn ngắn hoặc đặt `gymbase.cxxBuildDir` (mục 5) |
| `SDK location not found` | Chưa đặt `ANDROID_HOME` và SDK không nằm ở vị trí mặc định |
| `Package ... not found` khi chạy `sdkmanager` | Sai kiểu tên gói, xem ghi chú cuối mục 2 |
| App mở lên nhưng mọi request lỗi mạng | `EXPO_PUBLIC_API_URL` sai, hoặc điện thoại không cùng mạng với backend `http://`. Sửa `.env.production` rồi build lại |
| Bài viết hiện khung ảnh trống, tải ảnh lên lỗi | MinIO chưa chạy, hoặc `Storage:PublicServiceUrl` của backend không phải địa chỉ điện thoại vào được ([chay-mobile.md](chay-mobile.md)) |
| Script dừng vì thiếu `google-services.json` | Đặt tệp vào `apps/mobile/` (mục 4) hoặc thêm `--allow-no-push` |
| Google Play báo tệp ký bằng khóa debug hoặc sai khóa | Chưa khai bốn thuộc tính ở mục 3, hoặc dùng khóa khác với lần tải lên đầu tiên |
| Google Play báo trùng `versionCode` | Tăng `versionCode` (mục 6) rồi build lại |
