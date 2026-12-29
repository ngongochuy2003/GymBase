# Quy ước response của API

Tài liệu này mô tả API trả gì khi thành công, trả gì khi lỗi, và bộ mã lỗi dùng chung cho
web và mobile. Đây là nội dung của task **API-02** và mục 6, 7 trong
[`docs/api/viec-con-lai-base.md`](../../../docs/api/viec-con-lai-base.md).

| Phần | Trạng thái |
| --- | --- |
| Dạng danh sách `{ data, meta }` | **Đã chốt 08/11, đã làm** (`PagingResult<T>`) |
| Các response thành công khác | **Đã làm** trong `BaseCrudController` |
| Dạng lỗi (ProblemDetails), bộ mã lỗi, exception | **Đã làm 08/11** (mục 7): exception ở `GymBase.Base/Exceptions`, handler ở `GymBase.Base.Hosting/Errors`, mobile đọc qua `toApiError` |
| Sort, filter | **Đã chốt 08/11, đã làm** (`PagingQuery`, `QueryColumns`) |

Khi một phần đề xuất được chốt hoặc làm xong, sửa bảng trên.

---

## 1. Nguyên tắc

1. **Mã HTTP cho biết loại kết quả.** Client biết thành công hay lỗi nhờ mã HTTP, không cần đọc
   cờ `success` trong body.
2. **Khi thành công, trả thẳng dữ liệu, không bọc envelope.** Không có `{ success, data, message }`.
   Riêng danh sách có dạng `{ data, meta }` vì cần trả kèm thông tin phân trang.
3. **Khi lỗi, luôn trả ProblemDetails** (RFC 9457), kèm `code` cho biết lý do cụ thể.
4. **Tên trường JSON là snake_case**, trùng tên cột (quy ước Q2): `ten_dang_nhap`, `page_size`,
   `trace_id`. Riêng khóa chính là `id`.
5. **Không lộ chi tiết nội bộ.** Stack trace, câu SQL, tên class chỉ ghi vào log, không bao giờ
   nằm trong response.

---

## 2. Khi thành công

| Thao tác | HTTP | Body |
| --- | --- | --- |
| Lấy 1 bản ghi `GET /{id}` | 200 | DTO |
| Lấy danh sách `GET /` | 200 | `{ data, meta }` (mục 2.1) |
| Thêm `POST /` | 201, header `Location` trỏ tới bản ghi mới | DTO vừa tạo |
| Sửa `PUT /{id}` | 200 | DTO sau khi sửa |
| Xóa `DELETE /{id}` | 204 | Không có body |
| Thao tác khác (đăng nhập, đổi mật khẩu…) | 200 nếu có dữ liệu trả về, 204 nếu không | DTO hoặc không có |

Ví dụ lấy 1 bản ghi:

```json
{
  "id": "0193f0a0-0000-7000-8000-000000000001",
  "ten_dang_nhap": "admin",
  "ho_ten": "Quản trị viên",
  "vai_tro": "Admin",
  "dang_hoat_dong": true,
  "ngay_tao": "2026-11-01T00:00:00Z",
  "ngay_chinh_sua": null
}
```

Thời gian luôn là UTC, có hậu tố `Z` (quy ước Q7). Client tự đổi sang giờ địa phương khi hiển thị.

### 2.1. Danh sách có phân trang

Request: `GET /api/v1/web/users?page=2&page_size=20&search=an`

| Tham số | Mặc định | Ghi chú |
| --- | --- | --- |
| `page` | 1 | Nhỏ hơn 1 thì tự đưa về 1 |
| `page_size` | 20 | Tối đa 100; nhỏ hơn 1 thì về 20. **Không có giá trị "lấy tất cả"** |
| `search` | (trống) | Tự cắt khoảng trắng; mỗi màn hình tự quyết định tìm theo cột nào |
| `sort` | mới tạo trước | `sort=-ngay_tao,ho_ten`, dấu `-` là giảm dần |
| `filter` | (trống) | `filter=vai_tro:eq:Trainer,ngay_tao:gte:2026-11-01`, các điều kiện kết hợp AND |

Mỗi điều kiện `filter` có dạng `cot:toan_tu:gia_tri`:

| Toán tử | Ý nghĩa | Dùng cho |
| --- | --- | --- |
| `eq`, `ne` | Bằng, khác | Mọi kiểu |
| `gt`, `gte`, `lt`, `lte` | Lớn hơn, lớn hơn hoặc bằng, nhỏ hơn, nhỏ hơn hoặc bằng | Số, thời gian |
| `contains` | Chứa chuỗi | Chuỗi |

- Giá trị không được chứa dấu phẩy. Thời gian không ghi múi giờ được hiểu là UTC.
- So sánh chuỗi theo collation của cột, tức không phân biệt hoa thường.
- Client phải mã hóa URL cho giá trị có ký tự đặc biệt.
- Luôn sắp thêm theo Id giảm dần ở cuối để thứ tự giữa các trang ổn định.

Mỗi bảng khai báo danh sách cột được phép sort và filter. Gửi cột ngoài danh sách, sai cú pháp, toán
tử không hợp với kiểu cột, hoặc giá trị sai kiểu thì trả 400 `VALIDATION_FAILED`, `errors` có khóa
`sort` hoặc `filter`.

Response:

```json
{
  "data": [
    { "id": "…", "ten_dang_nhap": "an.nv", "ho_ten": "Nguyễn Văn An" }
  ],
  "meta": {
    "page": 2,
    "page_size": 20,
    "total": 57,
    "total_page": 3,
    "ranger": { "from": 21, "to": 40 }
  }
}
```

| Trường | Ý nghĩa |
| --- | --- |
| `data` | Các bản ghi của trang này; mảng rỗng nếu không có |
| `meta.page`, `meta.page_size` | Giá trị **sau khi** đã đưa về hợp lệ, có thể khác giá trị client gửi |
| `meta.total` | Tổng số bản ghi thỏa điều kiện, tính trên mọi trang |
| `meta.total_page` | Tổng số trang; 0 khi không có bản ghi |
| `meta.ranger` | Thứ tự bản ghi đầu và cuối của trang này (đếm từ 1), dùng để hiện "21–40 trên 57". Là `0`–`0` khi không có bản ghi hoặc `page` vượt quá `total_page`. Tên `ranger` (không phải `range`) và `total_page` (số ít) là **cố ý**, giữ theo dạng của dự án tham khảo đã chốt ngày 08/11, nên không đổi |

Trang vượt quá số trang **không phải lỗi**: trả 200, `data` rỗng.

---

### 2.x. Danh sách tải theo con trỏ (tìm kiếm)

Danh sách cuộn vô hạn không đếm tổng (`CursorResult<T>`), đang dùng cho tìm kiếm và bảng tin của app (`/api/v1/mob/baiviet/feed`):

```json
{ "data": [], "meta": { "page_size": 20, "has_more": true, "cursor": "eyJ..." } }
```

Lấy đoạn sau bằng cách gửi lại nguyên văn `cursor`; `has_more = false` thì `cursor` là `null`. Client không tự đọc hay dựng con trỏ.

## 3. Khi lỗi

Mọi lỗi trả header `Content-Type: application/problem+json` và body (response thật của
`POST /api/v1/web/users` khi trùng tên đăng nhập):

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.10",
  "title": "Dữ liệu bị xung đột",
  "status": 409,
  "detail": "Tên đăng nhập 'an.nv' đã tồn tại.",
  "instance": "/api/v1/web/users",
  "code": "USER_USERNAME_TAKEN",
  "trace_id": "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01",
  "errors": {
    "ten_dang_nhap": ["Tên đăng nhập 'an.nv' đã tồn tại."]
  }
}
```

| Trường | Bắt buộc | Ý nghĩa |
| --- | --- | --- |
| `status` | Có | Trùng mã HTTP |
| `title` | Có | Tên ngắn tiếng Việt của loại lỗi, cố định theo `status` (mục 4.1) |
| `type` | Có | Link tới mục tương ứng của RFC 9110, do ASP.NET Core tự điền theo `status`. Client không cần dùng |
| `detail` | Có | Câu tiếng Việt **hiển thị được ngay cho người dùng**. Lỗi 500 chỉ có câu chung chung |
| `instance` | Có | Đường dẫn của request bị lỗi |
| `code` | Có | Mã lỗi (mục 4). **Client rẽ nhánh theo `code`**, không so chuỗi `detail` |
| `trace_id` | Có | Dùng để tìm log tương ứng. Khi báo lỗi, gửi kèm giá trị này |
| `errors` | Không | Chỉ có khi lỗi gắn với từng ô nhập. Khóa là tên trường JSON, giá trị là danh sách thông báo |

Lỗi nhập liệu (thiếu trường, sai độ dài, sai định dạng) do validator trong `BaseService` trả, thông
báo tiếng Việt, mỗi trường một lỗi.

Lỗi do framework tự trả cũng theo đúng dạng trên: 400 khi JSON hỏng hoặc sai kiểu (có `errors`), 404
khi sai đường dẫn, 405 khi sai method… `ProblemDetailsCustomizer` điền `title`, `detail`, `code`,
`trace_id` cho mọi ProblemDetails, kể cả những lỗi này.

**Hạn chế hiện tại:** lỗi JSON hỏng hoặc sai kiểu có khóa dạng `$.ten_dang_nhap` và thông báo tiếng Anh
của framework. Client không nên hiện `errors` của các lỗi này cho người dùng.

---

## 4. Mã lỗi

### 4.1. Mã chung

| HTTP | `code` | `title` | Khi nào dùng | Ví dụ |
| --- | --- | --- | --- | --- |
| 400 | `VALIDATION_FAILED` | Dữ liệu không hợp lệ | Nhập sai hoặc thiếu trường, sai định dạng, cột sort/filter không được phép. **Có `errors`** | Thiếu `ho_ten`, email sai định dạng |
| 401 | `UNAUTHORIZED` | Chưa xác thực | Chưa đăng nhập, token sai hoặc hết hạn, sai tên đăng nhập hoặc mật khẩu | Gọi API không kèm token |
| 403 | `FORBIDDEN` | Không có quyền | Đã đăng nhập nhưng không đủ quyền, tài khoản bị khóa | Học viên gọi API quản trị |
| 404 | `NOT_FOUND` | Không tìm thấy | Không có bản ghi theo id | `GET /users/{id}` với id không tồn tại |
| 409 | `DUPLICATE` | Dữ liệu bị xung đột | Trùng giá trị phải duy nhất | Trùng mã gói tập |
| 409 | `IN_USE` | Dữ liệu bị xung đột | Không xóa được vì bản ghi đang được bảng khác tham chiếu | Xóa người dùng đã có dữ liệu |
| 409 | `CONCURRENCY_CONFLICT` | Dữ liệu bị xung đột | Bản ghi đã bị người khác sửa trước, client cần tải lại | Hai người cùng sửa một hội viên |
| 422 | `BUSINESS_RULE` | Không thực hiện được | Dữ liệu đúng định dạng nhưng vi phạm quy tắc nghiệp vụ | Gia hạn gói tập đã hủy |
| 429 | `TOO_MANY_REQUESTS` | Thao tác quá nhanh | Vượt giới hạn số lần thao tác trong một khoảng thời gian; có thể kèm header `Retry-After` (giây). Mã chi tiết ví dụ `MESSAGE_RATE_LIMITED` | Gửi quá 30 tin trong 60 giây |
| 500 | `INTERNAL_ERROR` | Lỗi hệ thống | Lỗi không lường trước, kể cả lỗi DB. `detail` luôn là câu chung chung | Mất kết nối MySQL |

Mã HTTP khác do framework trả (405 sai method, 415 sai Content-Type…) có `code` = `HTTP_<mã>`, ví
dụ `HTTP_405`, `detail` = "Yêu cầu không hợp lệ.". Mã 5xx khác 500 cũng chỉ có câu chung chung.
Rate limit đăng nhập theo IP do middleware trả 429 trần (chưa qua exception này). Khi cần, có thể thêm mã riêng như 503 `SERVICE_UNAVAILABLE` (bảo trì).

**Tại sao lỗi nhập liệu là 400 chứ không phải 422?** `[ApiController]` của ASP.NET Core tự trả 400
khi body sai. Dùng 400 cho mọi lỗi nhập liệu thì lỗi do framework bắt và lỗi do FluentValidation
bắt (mục 8) cùng một mã. 422 để riêng cho lỗi nghiệp vụ, nên client phân biệt được "nhập sai"
(hiện lỗi dưới từng ô) với "không được phép làm việc này" (hiện thông báo chung).

**Tại sao 409 có hai mã?** Cả hai đều là xung đột với dữ liệu đang có, nhưng client xử lý khác
nhau: `DUPLICATE` thì báo người dùng sửa giá trị, `CONCURRENCY_CONFLICT` thì tải lại bản ghi.
Client phân biệt bằng `code`.

### 4.2. Mã chi tiết của từng nghiệp vụ

Khi client cần xử lý riêng một tình huống, module được thêm mã chi tiết hơn, **giữ nguyên mã
HTTP của mã chung tương ứng**.

- Dạng: `<ĐỐI_TƯỢNG>_<LÝ_DO>`, chữ in hoa, nối bằng `_`, tiếng Anh.
- Đã đưa ra thì không đổi tên và không đổi nghĩa, vì client đã rẽ nhánh theo nó. Bỏ mã thì đánh
  dấu ngừng dùng trong bảng, không dùng lại tên đó cho nghĩa khác.
- Không cần mã chi tiết thì dùng mã chung ở mục 4.1.

| HTTP | `code` | Hằng số | Khi nào | Trạng thái |
| --- | --- | --- | --- | --- |
| 409 | `USER_USERNAME_TAKEN` | `AuthErrorCodes.UserUsernameTaken` | Thêm người dùng trùng `ten_dang_nhap` với người dùng khác (không phân biệt hoa thường). `errors` có `ten_dang_nhap` | Đang dùng |
| 409 | `USER_EMAIL_TAKEN` | `AuthErrorCodes.UserEmailTaken` | Thêm, sửa hoặc tự đăng ký (`/auth/register`) trùng `email` với người dùng khác (không phân biệt hoa thường). `errors` có `email` | Đang dùng |
| 422 | `USER_SELF_LOCKOUT` | `AuthErrorCodes.UserSelfLockout` | Admin sửa chính mình với `dang_hoat_dong = false` hoặc đổi `vai_tro` | Đang dùng |
| 409 | `AUTH_EMAIL_USED_PASSWORD` | `AuthErrorCodes.EmailUsedPassword` | Đăng nhập Google mà email đã thuộc tài khoản có mật khẩu (không tự liên kết). `errors` có `email` | Đang dùng |
| 401 | `AUTH_GOOGLE_TOKEN_INVALID` | `AuthErrorCodes.GoogleTokenInvalid` | ID token của Google sai chữ ký, `aud`, `iss`, hết hạn, hoặc chưa cấu hình `Google:ClientIds` | Đang dùng |
| 401 | `AUTH_GOOGLE_EMAIL_UNVERIFIED` | `AuthErrorCodes.GoogleEmailUnverified` | Tài khoản Google mới không có email đã xác minh nên không tạo được tài khoản | Đang dùng |
| 403 | `PROFILE_REQUIRED` | `BizErrorCodes.ProfileRequired` | Endpoint dùng policy `RequireProfile` mà tài khoản chưa thiết lập hồ sơ (nhóm người dùng); app dẫn tới bước thiết lập hồ sơ. Do `ProfileRequiredResultHandler` ở host trả | Đang dùng |
| 401 | `AUTH_INVALID_CREDENTIALS` | | Đăng nhập không thành công: sai email, sai mật khẩu, hoặc tài khoản bị khóa (dùng chung một mã để không lộ trạng thái tài khoản, xem [xac-thuc.md](xac-thuc.md)) | Đang dùng |
| 422 | `ROADMAP_NOT_FRIEND` | `BizErrorCodes.RoadmapNotFriend` | Tạo lộ trình mà có người được mời chưa phải bạn bè đã chấp nhận kết bạn | Đang dùng |
| 422 | `ROADMAP_QUOTA_EXCEEDED` | `BizErrorCodes.RoadmapQuotaExceeded` | Gói của tài khoản không cho tạo thêm lộ trình (số lộ trình hoặc số tuần) | Đang dùng |
| 422 | `ROADMAP_ALREADY_ACTIVE` | `BizErrorCodes.RoadmapAlreadyActive` | Tự tạo lộ trình hoặc chấp nhận lời mời khi đang tham gia một lộ trình khác còn hoạt động | Đang dùng |
| 422 | `ROADMAP_CLOSED` | `BizErrorCodes.RoadmapClosed` | Trả lời lời mời, gửi, sửa hoặc đánh giá check-in, ghi số đo của lộ trình đã đóng; đóng lại lộ trình đã đóng; nạp bản sửa và sửa kế hoạch của lộ trình đã đóng | Đang dùng |
| 422 | `ROADMAP_FIELD_LOCKED` | `BizErrorCodes.RoadmapFieldLocked` | Sửa lộ trình (`PUT /mob/lo-trinh/{id}`) mà gửi `ngay_bat_dau`, `ngay_ket_thuc`, `so_tuan`, `loai_lo_trinh` hoặc `hoc_vien_ids`; hoặc đổi lịch vào ngày cuối của lộ trình (ngày mai đã ngoài lộ trình) | Đang dùng |
| 422 | `SCHEDULE_DATE_INVALID` | `BizErrorCodes.ScheduleDateInvalid` | Dời buổi tập (`POST /mob/lo-trinh/{id}/buoi-tap/{dongId}/doi`) sang hôm nay, quá khứ, ngoài lộ trình hoặc ngày cuối; hoặc buổi đang ở ngày cuối | Đang dùng |
| 422 | `SCHEDULE_DAY_TAKEN` | `BizErrorCodes.ScheduleDayTaken` | Dời buổi tập vào ngày lộ trình đó đã có buổi tập khác | Đang dùng |
| 422 | `CHECK_IN_OUT_OF_WINDOW` | `BizErrorCodes.CheckInOutOfWindow` | Gửi check-in lần đầu khi chưa tới hoặc đã qua khung; ghi cân nặng, ảnh cơ thể khi hôm nay không đến hạn | Đang dùng |
| 422 | `CHECK_IN_APPROVED` | `BizErrorCodes.CheckInApproved` | Sửa check-in đã duyệt của lộ trình có PT | Đang dùng |
| 422 | `CHECK_IN_CHANGED` | `BizErrorCodes.CheckInChanged` | Đánh giá bản check-in học viên vừa sửa (lệch số phiên bản); app tải bản mới rồi PT đánh giá lại. Duyệt nhiều bản (`POST /mob/check-in/duyet-nhieu`) không trả lỗi mà đặt mã vào `bo_qua[].ly_do` (cả `CHECK_IN_REVIEWED`, `ROADMAP_CLOSED`) | Đang dùng |
| 422 | `CHECK_IN_REVIEWED` | `BizErrorCodes.CheckInReviewed` | Đánh giá check-in đã được đánh giá | Đang dùng |
| 403 | `PT_NOT_VERIFIED` | `BizErrorCodes.PtNotVerified` | PT chưa được xác minh (hoặc tài khoản bị khóa) mà quản lý học viên | Đang dùng |
| 404 | `PROFILE_NOT_FOUND` | `BizErrorCodes.ProfileNotFound` | Tài khoản chưa thiết lập hồ sơ mà đọc hồ sơ (`GET /mob/ho-so`) | Đang dùng |
| 400 | `CATEGORY_INVALID` | `BizErrorCodes.CategoryInvalid` | Mã danh mục (mục tiêu, khu vực, chuyên môn) không tồn tại hoặc đã ẩn. `errors` có trường tương ứng | Đang dùng |
| 400 | `ROLE_INVALID` | `BizErrorCodes.RoleInvalid` | `loai_nguoi_dung` không phải `hoc_vien`/`pt`/`ca_hai`, hoặc tài khoản học viên gửi thông tin PT | Đang dùng |
| 401 | `AUTH_TOTP_REQUIRED` | `AuthErrorCodes.TotpRequired` | Mật khẩu đúng nhưng tài khoản bật hai lớp mà request chưa có `ma_hai_lop`; client hiện ô nhập mã rồi gửi lại | Đang dùng |
| 401 | `AUTH_TOTP_INVALID` | `AuthErrorCodes.TotpInvalid` | Mã hai lớp lúc đăng nhập sai, hết hạn hoặc đã dùng | Đang dùng |
| 422 | `AUTH_TOTP_ALREADY_ENABLED` | `AuthErrorCodes.TotpAlreadyEnabled` | Khởi tạo hai lớp khi đang bật | Đang dùng |
| 422 | `PT_VERIFICATION_STATE_CHANGED` | `BizErrorCodes.PtVerificationStateChanged` | Duyệt, từ chối, thu hồi mà trạng thái xác minh không còn phù hợp (Admin khác vừa xử lý) | Đang dùng |

Thêm mã mới thì thêm một dòng vào bảng này, cùng commit với code dùng mã đó.

---

## 5. Hiện thực ở backend

| Exception (`GymBase.Base.Exceptions`) | HTTP | `code` mặc định |
| --- | --- | --- |
| `ValidationFailedException` | 400 | `VALIDATION_FAILED` |
| `UnauthorizedException` | 401 | `UNAUTHORIZED` |
| `ForbiddenException` | 403 | `FORBIDDEN` |
| `NotFoundException` | 404 | `NOT_FOUND` |
| `ConflictException` | 409 | `DUPLICATE` |
| `ConcurrencyException` | 409 | `CONCURRENCY_CONFLICT` |
| `BusinessRuleException` | 422 | `BUSINESS_RULE` |
| `TooManyRequestsException` | 429 | `TOO_MANY_REQUESTS` (kèm `Retry-After` nếu có) |
| Exception khác | 500 | `INTERNAL_ERROR` |

- Tất cả kế thừa `BusinessException`, có `Kind` (loại lỗi), `Code`, `Message` (thành `detail`) và
  `Errors` (thành `errors`). BL chỉ biết `BusinessErrorKind`, không biết mã HTTP; tầng API đổi
  `Kind` sang mã HTTP (`AppExceptionHandler.ToStatusCode`).
- Hàm khởi tạo nhận `code` để thay bằng mã chi tiết. Lỗi gắn với một trường thì truyền tên trường
  để có `errors`, ví dụ trong `TaiKhoanService.BLBeforeCreateAsync`:

  ```csharp
  throw new ConflictException(
      nameof(TaiKhoanCreateDto.ten_dang_nhap),
      $"Tên đăng nhập '{tenDangNhap}' đã tồn tại.",
      AuthErrorCodes.UserUsernameTaken);
  ```

- Hằng số mã lỗi: mã chung ở `ErrorCodes` (`GymBase.Base`), mã chi tiết ở `<Nhóm>ErrorCodes` trong
  BL của nhóm (ví dụ `GymBase.BLAuth.AuthErrorCodes`).
- `BaseService` tự ném `NotFoundException` khi xem, sửa, xóa bản ghi không có. Câu báo lỗi dùng
  `EntityDisplayName` (ví dụ `TaiKhoanService` đặt là "người dùng").
- `AppExceptionHandler` (`IExceptionHandler`, ở `GymBase.Base.Hosting/Errors`) đổi exception thành
  ProblemDetails. Controller **không** viết `try/catch`. Lỗi 4xx ghi log mức Information; lỗi
  khác ghi log mức Error kèm stack trace, rồi trả `detail` chung chung. Request bị client hủy
  không ghi log lỗi.
- `ProblemDetailsCustomizer` điền `title`, `detail`, `code`, `trace_id`, `instance` cho mọi
  ProblemDetails, kể cả lỗi framework tự trả.
- `AddAppApi()` / `UseAppApi()` trong `GymBase.Base.Hosting` đăng ký xử lý lỗi và đặt nó đầu pipeline.
- Test: `tests/Integration/GymBase.IntegrationTests/ErrorHandlingTests.cs` gọi HTTP thật qua TestServer cho từng
  loại lỗi.

**So với dự án tham khảo (dev-HuyNgo).** Dự án đó có `ErrorCode` 404, 460–464, nhưng các số này
không thành mã HTTP: mọi lỗi nghiệp vụ, kể cả không tìm thấy, đều trả 400, còn lỗi khác trả 500
kèm stack trace. Các mã `CreateFailed`, `UpdateFailed`, `DeleteFailed` không nói lý do lỗi nên bị
dùng lẫn (ví dụ dùng `UpdateFailed` cho "không tìm thấy"). Tiền tố `"Show:"` trong thông báo dùng
để báo cho frontend biết câu nào hiện được. GymBase thay tất cả bằng mã HTTP đúng nghĩa, `code`
rõ lý do, và quy tắc "`detail` của lỗi 4xx luôn hiện được".

---

## 6. Phía client

- **Lỗi 4xx:** hiện `detail`. Nếu có `errors` thì hiện lỗi dưới từng ô nhập.
- **Lỗi 500, lỗi mạng, hết thời gian chờ, response không có body:** hiện câu chung chung của
  client, không hiện nội dung từ server.
- **401:** thử refresh token một lần. Không được thì đăng xuất.
- Rẽ nhánh theo `code`. Gặp `code` lạ thì xử lý theo mã HTTP.
- Khi báo lỗi cho người dùng hoặc gửi log, kèm `trace_id`.

**Mobile:** `toApiError` trong `apps/mobile/src/core/api/api-error.ts` đọc ProblemDetails thành
`ApiError` có `message` (là `detail` với lỗi 4xx), `status`, `code`, `fieldErrors` (từ `errors`) và
`traceId`. Lỗi 5xx và response không có ProblemDetails dùng câu dự phòng theo mã HTTP, `code` là
`HTTP_<mã>`; lỗi mạng là `NETWORK`, hết thời gian chờ là `TIMEOUT`.
