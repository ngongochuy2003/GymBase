# Nhắn tin và gọi điện trong GymBase

> **Ngày viết:** 08/12/2026 · **Cập nhật:** 11/12/2026 · **Trạng thái:** thiết kế đã chốt (phần 3 còn chờ xác nhận); đã triển khai một phần, phần nào đã làm ghi ở từng mục: chat 1-1 realtime, Nhóm chat theo Lộ trình nhóm (backend, #77) và Nhóm chat trên app (#78); Gọi 1-1 phần backend (#73: bắt đầu, nghe, từ chối, hủy, kết thúc, cuộc gọi nhỡ, báo bận, giới hạn gọi; #74: webhook LiveKit, mất kết nối, đối chiếu phòng, chặn; xem mục 2.10); chuông cuộc gọi (#75: sự kiện và push ưu tiên cao, nhiều máy; xem mục 2.11); Gọi nhóm phần backend (#79; xem mục 2.10); app gọi 1-1 đã viết, chưa thử trên máy thật (#76, xem mục 2.17); app gọi nhóm đã viết, chưa thử trên máy thật (#80, xem mục 2.18); đã kiểm trên MySQL 8.4 thật (migration, truy vấn, tranh chấp của chat và gọi) và với LiveKit server 1.13 thật chạy local (token, Twirp, webhook, mất kết nối, đối chiếu phòng, gọi nhóm; xem mục 2.15); chưa thử LiveKit trên VPS qua mạng thật, chưa thử chuông khi tắt app trên máy thật (#64, #81) · **Đối chiếu code:** 00ced4a

Tài liệu trả lời hai câu hỏi: **người dùng làm được gì** (phần 1) và **hệ thống chạy ra sao** (phần 2).
Đọc phần 1 không cần biết lập trình.

---

# 1. Người dùng làm được gì

## 1.1. Làm cho ai

Chủ yếu để **PT kèm học viên từ xa**. Người dùng khác vẫn nhắn tin riêng với nhau được như bình thường.

## 1.2. Đợt này có và chưa có

**Có:**
- Nhắn tin riêng giữa hai người, và nhắn trong nhóm
- Gửi chữ, ảnh, video và tin ghi âm, biết ai đã xem, thu hồi tin
- Gọi thoại và gọi video, cho hai người hoặc cả nhóm
- Điện thoại vẫn đổ chuông khi đã tắt app

**Chưa có:** sửa tin, gửi thẻ lộ trình, "đang nhập...", trạng thái đang online, ghi âm hoặc ghi hình cuộc gọi,
nhóm tự tạo, bản cho iPhone.

Làm phần **hai người trước, nhóm sau**.

## 1.3. Nhắn tin riêng

**Hai người đã là bạn:** nhắn và gọi thoải mái.

**Chưa là bạn:** tin đầu tiên vào mục **"Tin nhắn chờ"** của người nhận.
- Người gửi chỉ được gửi **một tin chữ**, chưa gửi được ảnh, chưa gọi được.
- Người nhận **chấp nhận** thì hai bên nói chuyện bình thường.
- Người nhận **từ chối** thì người gửi không nhắn thêm được, trừ khi sau này hai bên kết bạn. Chấp nhận kết bạn thì hội thoại đang chờ hoặc đã từ chối thành hội thoại bình thường ngay.

**Chặn:** một người chặn người kia thì cả hai không nhắn, không gọi cho nhau được. Tin cũ vẫn còn.

Đã chấp nhận trò chuyện rồi thì hủy kết bạn vẫn nhắn được. Muốn cắt hẳn thì chặn.

## 1.4. Nhóm

Nhóm đi theo **lộ trình nhóm** (một PT kèm chung nhiều học viên). Không ai phải tạo nhóm hay thêm người bằng tay.

| Khi | Thì |
| --- | --- |
| Có lộ trình nhóm | Có một nhóm chat cho PT và các học viên |
| Học viên nhận lời tham gia | Được vào nhóm, **chỉ thấy tin từ lúc vào** |
| Học viên chưa trả lời lời mời | Chưa ở trong nhóm |
| Học viên bị chấm dứt khỏi lộ trình, hoặc chặn PT | Không xem, không nhắn, không gọi trong nhóm nữa |
| Lộ trình kết thúc | Nhóm chỉ còn để đọc lại |

- Nhóm tối đa **50 người**.
- Hai học viên chặn nhau **vẫn ở chung nhóm** và thấy tin của nhau. Chặn chỉ cắt liên lạc riêng.

## 1.5. Tin nhắn

- Người gửi thấy tin đang ở bước nào: **đang gửi → đã gửi → đã xem**. Nếu lỗi thì bấm gửi lại.
- Trong nhóm thấy được những ai đã xem.
- Mạng yếu cũng **không mất tin, không bị gửi đúp**. Mở lại app là thấy đủ và đúng thứ tự.
- **Thu hồi:** chỉ thu hồi được tin của mình. Mọi người thấy dòng "Tin nhắn đã được thu hồi".

## 1.6. Thông báo

- Thông báo trên điện thoại hiện **tên người gửi và nội dung tin**.
- Tin nhắn không nằm trong mục Thông báo của app. Số tin chưa đọc hiện ở tab **Tin nhắn**.
- Tắt chuông được cho từng nhóm.

## 1.7. Gọi hai người

Gọi được khi hai người đã trò chuyện bình thường (không phải tin chờ) và không ai chặn ai.

| Chuyện xảy ra | Kết quả |
| --- | --- |
| Người nhận bấm nghe | Bắt đầu nói chuyện |
| Người nhận bấm từ chối | Cuộc gọi dừng |
| Đổ chuông 30 giây không ai nghe | "Cuộc gọi nhỡ" |
| Người gọi tắt trước khi được nghe | Cuộc gọi bị hủy |
| Người nhận đang có cuộc gọi khác | Báo "Máy bận" |
| Đang nói mà mất mạng quá 30 giây | Cuộc gọi tự kết thúc |

- Người nhận đăng nhập nhiều máy thì **tất cả cùng đổ chuông**; một máy nghe thì các máy kia im.
- Mỗi cuộc gọi để lại một dòng trong khung chat, ví dụ "Cuộc gọi video 5 phút".
- Không ghi âm, ghi hình. Chỉ lưu ai gọi, lúc nào, bao lâu.

## 1.8. Gọi nhóm

- **Ai trong nhóm cũng gọi được.**
- Mỗi nhóm chỉ có **một cuộc gọi một lúc**. Người bấm gọi sau sẽ vào luôn cuộc đang diễn ra.
- Mọi người đổ chuông, trừ ai đã tắt chuông nhóm.
- Lỡ cuộc gọi vẫn bấm **"Tham gia"** được khi nó còn diễn ra.
- Gọi video tối đa **8 người**; gọi thoại nhóm tối đa **20 người** (đề xuất, chưa được xác nhận, cấu hình `CuocGoi:NguoiToiDaGoiThoaiNhom`).
- Không ai vào thì chuông dừng sau 30 giây và cuộc gọi tự kết thúc. Bị loại khỏi nhóm hoặc bị chặn giữa cuộc thì bị đuổi khỏi cuộc gọi. Nhóm chỉ đọc không gọi được.

---

# 2. Thiết kế kỹ thuật

Tên bảng, cột, route, sự kiện dưới đây là thiết kế đề xuất, được phép chỉnh khi viết code. Số liệu ghi **giả định** chưa đo.

## 2.1. Yêu cầu phi chức năng

| Mã | Yêu cầu | Mục tiêu |
| --- | --- | --- |
| NF1 | Người online đồng thời | 800 (thường 500) |
| NF2 | Cuộc gọi đồng thời | 50, video tối đa 720p |
| NF3 | Độ bền tin nhắn | Đã trả "đã gửi" thì không mất (trừ mất đĩa, khi đó khôi phục từ backup và binlog) |
| NF4 | Độ trễ tin khi hai bên đang mở app | p95 dưới 1 giây (đề xuất) |
| NF5 | Độ trễ đổ chuông | p95 dưới 5 giây (đề xuất) |
| NF6 | Hạ tầng | Một VPS, Docker Compose, một instance API |
| NF7 | Chi phí | Không dịch vụ gọi trả phí |

## 2.2. Bài toán tải

### Giả định

| Mã | Giả định |
| --- | --- |
| A1 | 800 người online cao điểm, trung bình 1,2 thiết bị mỗi người |
| A2 | 30% người online đang chat, mỗi người 4 tin/phút |
| A3 | 80% tin là 1-1, 20% là nhóm; nhóm trung bình 15 người |
| A4 | 4.000 người dùng mỗi ngày, mỗi người gửi 20 tin/ngày; 5% tin có ảnh khoảng 300 KB |
| A5 | Một dòng tin kèm index khoảng 1 KB |

### Kết nối và tin nhắn

| Đại lượng | Cách tính | Kết quả |
| --- | --- | --- |
| Kết nối SignalR | 800 × 1,2 | ~1.000 |
| Ping giữ kết nối (15 giây) | 1.000 / 15 | ~67 gói/giây mỗi chiều |
| Tin gửi cao điểm | 800 × 30% × 4 / 60 | **16 tin/giây** |
| Mức thiết kế | khoảng 3 lần dự phòng | **50 tin/giây** |
| Người nhận trung bình mỗi tin | 0,8 × 1 + 0,2 × 14 | 3,6 |
| Sự kiện SignalR | 16 × (3,6 + 1 người gửi) × 1,2 | ~90/giây (mức thiết kế ~280) |
| Dòng ghi DB | mỗi tin: bộ đếm, tin, mốc đọc, 3,6 dòng push ≈ 6,6 | ~105/giây (mức thiết kế ~330) |
| Push cần gửi | 16 × 3,6 | **~58/giây** (mức thiết kế ~180) |

Bộ nhớ cho 1.000 kết nối: chưa có số công bố đáng tin; tạm dự trù 100 KB mỗi kết nối, khoảng 100 MB, **phải đo**.

Trường hợp xấu nhất lý thuyết (mọi tin đều vào nhóm 50 người) là 50 × 49 ≈ 2.450 push/giây. Không thiết kế cho mức này, nhưng cần giới hạn tốc độ gửi theo tài khoản.

### Dung lượng một năm

| Dữ liệu | Cách tính | Một năm |
| --- | --- | --- |
| Tin nhắn (MySQL) | 80.000 tin/ngày × 1 KB | ~29 GB |
| Ảnh (S3) | 4.000 ảnh/ngày × 300 KB | ~440 GB |
| Dòng hàng đợi push | ~290.000/ngày | **phải dọn**; giữ 7 ngày là ~2 triệu dòng |

### Băng thông cuộc gọi

SFU nhận một luồng từ mỗi người rồi chuyển cho từng người còn lại. Bitrate giả định (đặt trong cấu hình app): thoại 50 kbps kể cả phần bao, video 540p 1 Mbps, 720p 1,7 Mbps, ô nhỏ 180p 0,15 Mbps.

| Loại cuộc gọi | Chiều ra của server |
| --- | --- |
| Thoại 1-1 | 2 × 0,05 = 0,1 Mbps |
| Video 1-1 720p | 2 × 1,7 = 3,4 Mbps |
| Video 1-1 540p | 2 × 1 = 2 Mbps |
| Video nhóm 8, một hình lớn và 6 ô nhỏ | 8 × (1,7 + 6 × 0,15) ≈ 21 Mbps |
| Video nhóm 8, tất cả 540p | 8 × 7 × 1 = 56 Mbps |

| Kịch bản 50 cuộc | Chiều ra |
| --- | --- |
| Toàn thoại | 5 Mbps |
| Hỗn hợp: 35 thoại, 12 video 720p, 3 nhóm video | 3,5 + 41 + 63 ≈ **108 Mbps** |
| Toàn video 1-1 720p | **170 Mbps** (chiều vào tương đương) |

Lưu lượng tháng, giả định mỗi ngày tương đương 2 giờ ở kịch bản hỗn hợp: 108 / 8 × 7.200 giây ≈ 97 GB/ngày ≈ **2,9 TB/tháng**.

**Kết luận chọn VPS:** đường truyền duy trì được từ 300 Mbps, hạn mức lưu lượng từ 4 TB/tháng; khởi điểm đề xuất 4 vCPU, 8 GB RAM, SSD. Mức CPU của LiveKit phải đo bằng `lk load-test` trên đúng VPS. Mặc định video 540p, 720p khi mạng tốt.

### Điểm nghẽn trong code hiện tại

| Thứ tự | Điểm nghẽn | Số liệu | Cách xử lý |
| --- | --- | --- | --- |
| 1 | Worker push gửi **tuần tự** từng dòng, từng thiết bị (`ThongBaoDayService`, lô 50) | Giả định mỗi lần gọi FCM 100–200 ms thì được 5–10/giây, **cần ~58** | Gửi song song 20–50 luồng (~100–500/giây); tách lượt xử lý chat khỏi nhắc lịch để chat dồn không làm trễ nhắc |
| 2 | Danh sách hội thoại truy vấn khoảng 5 lần **cho mỗi** hội thoại | 20 hội thoại ≈ 100 truy vấn một lần mở | Gom thành vài truy vấn, phân trang |
| 3 | API khởi động lại, mọi máy kết nối lại cùng lúc | 800 máy × 100 truy vấn = 80.000 truy vấn | Kết nối lại lùi ngẫu nhiên 0–30 giây (~27 máy/giây), và sửa điểm 2 |
| 4 | Chỉ có rate limit cho đăng nhập | Một tài khoản có thể spam nhóm 50 người | Giới hạn gửi tin và bắt đầu gọi theo tài khoản (đề xuất 30 tin/phút, 5 cuộc gọi/phút). **Đã làm phần giới hạn tin** (30 tin/60 giây, cấu hình `NhanTin`, vượt thì 429 `MESSAGE_RATE_LIMITED` kèm `Retry-After`); **giới hạn gọi đã làm** (5 cuộc/60 giây, cấu hình `CuocGoi`, vượt thì 429 `CALL_RATE_LIMITED`). Đây là giới hạn mềm: đếm rồi mới chèn, không nguyên tử, nên request đồng thời có thể vượt một chút |

Số 16 tin/giây rất nhỏ với MySQL và SignalR. **Thứ quyết định chi phí và giới hạn là push và băng thông video.**

## 2.3. Kiến trúc tổng thể

```mermaid
flowchart TB
    APP["App Android (Expo)"]
    FCM[FCM]
    S3[(S3)]
    subgraph VPS["VPS - Docker Compose"]
        NG["nginx :443"]
        subgraph API["GymBase.API (modular monolith)"]
            REST[REST controllers]
            HUB[SignalR hub]
            BLN[BLNhanTin]
            BLC[BLCuocGoi]
            BLL[BLLoTrinh]
            W1[Worker push]
            W2[Worker cuộc gọi: hết hạn, đối chiếu]
        end
        DB[(MySQL 8.4)]
        LK["LiveKit (SFU + TURN)"]
    end
    APP -- HTTPS --> NG --> REST
    APP -- WSS /hubs/realtime --> NG --> HUB
    APP -- WSS signaling --> NG --> LK
    APP -- "UDP media / TURN" --> LK
    APP -- presigned --> S3
    REST --> BLN & BLC & BLL
    BLL --> BLN
    BLC --> BLN
    BLN & BLC --> DB
    BLN & BLC --> HUB
    BLC -- Room API --> LK
    LK -- webhook --> REST
    W1 & W2 --> DB
    W1 --> FCM
    BLC -- chuông, gửi ngay --> FCM
    FCM --> APP
```

Ba nguyên tắc: **MySQL là nguồn sự thật**; **mọi thay đổi đi qua REST**; **SignalR, FCM, webhook đều được phép rớt** vì luôn có cách đối chiếu lại.

## 2.4. Chọn gì và vì sao

### Hình dạng backend

| Phương án | Đánh giá |
| --- | --- |
| **Thêm module vào monolith (chọn)** | Dùng lại auth, transaction, test, triển khai. 16 tin/giây không cần tách |
| Service chat riêng | Tách được tải, nhưng phải đồng bộ quyền (bạn bè, chặn, lộ trình) qua mạng và thêm vận hành |

Xem lại khi: một instance không đủ CPU, hoặc cần deploy chat độc lập.

### Đẩy sự kiện xuống app

| Phương án | Được | Mất |
| --- | --- | --- |
| **SignalR (chọn)** | Có sẵn trong ASP.NET Core; gửi theo tài khoản; tự hạ xuống SSE/long polling; dùng chung JWT | Giao thức riêng, app cần `@microsoft/signalr`; nhiều instance cần backplane và sticky session |
| WebSocket thuần | Nhẹ, chuẩn mở | Tự viết heartbeat, reconnect, đóng gói tin, định tuyến |
| SSE | Đơn giản, đúng nhu cầu một chiều | React Native không có sẵn; tự làm định tuyến |
| Polling | Dễ nhất | 800 máy hỏi mỗi 3 giây ≈ 270 request/giây phần lớn vô ích, trễ tới 3 giây, tốn pin |
| MQTT (EMQX) | Hợp mạng di động, quy mô lớn | Thêm một broker và một lớp phân quyền topic |
| Firebase/Firestore | Gần như không phải vận hành | Dữ liệu chat rời MySQL, quyền viết hai nơi, tính phí theo lượt đọc, khóa vào Google |

### Đường ghi

| Phương án | Đánh giá |
| --- | --- |
| **REST (chọn)** | Giữ validator, mã lỗi, chống trùng, test đang có; retry rõ ràng theo HTTP |
| Gọi method trên hub | Bớt overhead mỗi tin, nhưng thành đường ghi thứ hai phải lặp lại xác thực, lỗi, rate limit |

### Thứ tự và tải bù

| Phương án | Đánh giá |
| --- | --- |
| **Bộ đếm theo hội thoại (chọn)** | Liên tục, so sánh được, phát hiện thiếu; thu hồi lấy số mới nên đồng bộ được. Giá: khóa dòng hội thoại khi ghi |
| `ngay_gui` (đang dùng để phân trang) | Trùng mốc hoặc commit lệch thứ tự làm sót tin |
| UUIDv7 của tin | Theo thời gian sinh chứ không theo thứ tự commit; không phát hiện được lỗ |
| Số tăng toàn cục | Thành điểm tranh chấp chung, và số nhỏ có thể commit sau số lớn |

Khóa theo từng hội thoại nên chỉ người trong cùng nhóm chờ nhau; nhóm 50 người vài tin/giây không đáng kể.

### Lưu tin nhắn

| Phương án | Đánh giá |
| --- | --- |
| **MySQL sẵn có (chọn)** | ~29 GB/năm, ghi ~105 dòng/giây: thừa sức. Có transaction cùng nghiệp vụ |
| MongoDB, Cassandra, ScyllaDB | Lợi ở quy mô hàng nghìn ghi/giây trở lên; thêm hệ phải backup, mất transaction chung |

Xem lại khi bảng tin vượt hàng trăm triệu dòng (partition hoặc lưu trữ nguội).

### Hàng đợi push

| Phương án | Đánh giá |
| --- | --- |
| **Outbox trong MySQL, dùng lại worker (chọn)** | Ghi cùng transaction với tin, không mất khi sập; đã có retry và phân loại lỗi FCM. Phải sửa để gửi song song |
| RabbitMQ, Kafka | Thông lượng cao hơn nhiều, nhưng vẫn cần outbox để không lệch với DB, thêm một hệ vận hành |
| Gửi ngay trong request | Chậm request, sập là mất (ADR-2 đã loại) |

Redis chưa dùng: một instance giữ được kết nối trong bộ nhớ, trạng thái cuộc gọi nằm ở DB.

### Mô hình truyền thoại, video

| Mô hình | Upload mỗi máy, nhóm 8 | Server | Kết luận |
| --- | --- | --- | --- |
| Mesh P2P | 7 luồng, ~7 Mbps ở 540p | Chỉ TURN | Loại: 4G không kham, máy nóng |
| MCU (trộn hình) | 1 luồng, tải về 1 | Giải mã và mã hóa lại, rất tốn CPU | Loại trên một VPS |
| **SFU (chọn)** | 1 luồng (kèm simulcast) | Chỉ chuyển tiếp, tốn băng thông | Hợp 1-1 lẫn nhóm |

P2P cho riêng 1-1 sẽ tiết kiệm băng thông, nhưng thành hai đường code và hai bộ lỗi phải kiểm thử.

### Phần mềm SFU

| Phương án | Đánh giá |
| --- | --- |
| **LiveKit (chọn)** | Một binary, TURN tích hợp, có SDK React Native và Expo plugin, webhook, simulcast |
| mediasoup | Linh hoạt, nhưng là thư viện Node: phải tự viết server signaling, thêm một ngôn ngữ vận hành |
| Janus | Chín muồi, nhưng cấu hình plugin phức tạp, ít SDK di động |
| Jitsi | Trọn bộ họp, nặng nhiều thành phần, khó nhúng UI riêng |
| Agora, Twilio, Stream | Nhanh nhất, nhưng trả phí theo phút (trái NF7) |

SDK .NET cho token và webhook là gói cộng đồng (`Livekit.Server.Sdk.Dotnet`); cần xem chủ sở hữu trước khi dùng.

## 2.5. Ranh giới module

| Module | Giữ | Interface mới (trong `GymBase.ModuleContracts`) |
| --- | --- | --- |
| `BLNhanTin` | Hội thoại, tin, thành viên, tải bù | `IRealtimePublisher` (host hiện thực bằng SignalR) |
| `BLCuocGoi` (mới) | Máy trạng thái, quyền gọi, token | `IPhongGoi` (LiveKit), `IChuongGoi` (module ThongBao hiện thực qua `IPushSender`) |
| `BLLoTrinh` | Báo thành viên đổi trạng thái, lộ trình đóng | gọi `BLNhanTin` trong cùng transaction |

Phụ thuộc một chiều: `BLLoTrinh → BLNhanTin ← BLCuocGoi`.

## 2.6. Mô hình dữ liệu

```mermaid
erDiagram
    cuoc_tro_chuyen ||--o{ thanh_vien_cuoc_tro_chuyen : gom
    cuoc_tro_chuyen ||--o{ tin_nhan : chua
    cuoc_tro_chuyen ||--o{ cuoc_goi : co
    cuoc_goi ||--o{ cuoc_goi_thanh_vien : gom
    cuoc_goi |o--o| tin_nhan : "dòng trong chat"
```

| Bảng | Cột thêm hoặc bảng mới |
| --- | --- |
| `cuoc_tro_chuyen` | `lo_trinh_id` NULL unique (**đã làm**); `thu_tu_cuoi` bigint |
| `tin_nhan` | `thu_tu` (vị trí, không đổi); `thu_tu_thay_doi` (số của lần đổi cuối); `cuoc_goi_id` (**đã làm**, unique); loại thêm `cuoc_goi` (**đã làm**) |
| `cam_xuc_tin_nhan` (mới, **đã làm**) | `tin_nhan_id`, `tai_khoan_id` (khóa chính kép), `cam_xuc`, `ngay_tao`; tin có thêm `tep_tin_id`, `loai_tep` |
| `thanh_vien_cuoc_tro_chuyen` | `thu_tu_vao` (**đã làm**); `tat_thong_bao` (lưu ở cột `tat_chuong`); dùng `ngay_roi`, `ngay_doc_den` |
| `cuoc_goi` (**đã làm**) | `Id`, `cuoc_tro_chuyen_id`, `nguoi_goi_id`, `ma_client`, `loai` (thoai, video), `trang_thai` (do_chuong, dang_goi, ket_thuc), `ket_qua` (hoan_thanh, nho, tu_choi, huy, ban, loi), `ngay_tao`, `ngay_het_han` (hạn đổ chuông, thêm so với thiết kế đầu), `ngay_bat_dau`, `ngay_ket_thuc` |
| `cuoc_goi_thanh_vien` (**đã làm**) | `cuoc_goi_id`, `tai_khoan_id`, `trang_thai` (dang_do_chuong, da_vao, tu_choi, da_roi, nho), `thiet_bi_id`, `ngay_vao`, `ngay_roi`, `mat_ket_noi_luc` |

| Index, ràng buộc | Mục đích |
| --- | --- |
| unique `tin_nhan(cuoc_tro_chuyen_id, thu_tu)` | Phân trang, không trùng số |
| `tin_nhan(cuoc_tro_chuyen_id, thu_tu_thay_doi)` | Tải bù |
| unique `tin_nhan(nguoi_gui_id, ma_tin_nhan_client)` (đã có) | Chống gửi trùng |
| cột sinh `cuoc_tro_chuyen_song` = `cuoc_tro_chuyen_id` khi chưa kết thúc, unique (**đã làm**) | Một cuộc gọi sống mỗi hội thoại |
| cột sinh `tai_khoan_dang_noi` = `tai_khoan_id` khi `da_vao`, unique (**đã làm**) | Một người chỉ ở một cuộc gọi (báo bận không bị đua) |

Migration dữ liệu cũ: đánh `thu_tu` theo `(ngay_gui, Id)`, đặt `thu_tu_cuoi`, `thu_tu_vao = 0`.

## 2.7. Giao thức realtime

- Endpoint `/hubs/realtime`, JWT hiện có. WebSocket không gửi được header nên token đi qua query `access_token`; **nginx và API không được log query này**.
- Access token sống 15 phút: bật `CloseOnAuthenticationExpiration`, app lấy token mới trong `accessTokenFactory` rồi kết nối lại.
- Server gửi theo `tai_khoan_id` (mọi thiết bị). Không cho client tự xin vào group, nên không có đường nghe lén hội thoại.
- Heartbeat 15 giây, timeout 30 giây. Reconnect lùi dần có ngẫu nhiên.
- App chuyển nền thì đóng kết nối, dựa vào FCM; quay lại thì kết nối và tải bù.

| Sự kiện | Dữ liệu | App xử lý |
| --- | --- | --- |
| `TinNhanMoi` | tin, `thu_tu` | Nếu số = số đang có + 1 thì chèn; nhảy số thì tải bù. Phát cho cả người gửi để máy khác của họ thấy ngay (`la_cua_toi` = true). Bản của người gửi có `ma_tin_nhan_client` để app bỏ bong bóng "đang gửi" cùng mã |
| `TinNhanThayDoi` | `id`, `cuoc_tro_chuyen_id`, `thu_tu_thay_doi` | Thay nội dung bằng "đã thu hồi" (đã làm, phát cho mọi thành viên) |
| `CamXucThayDoi` | `id`, `cuoc_tro_chuyen_id`, `thu_tu_thay_doi`, `cam_xuc` (tính theo người nhận) | Thay cảm xúc của tin (**đã làm**) |
| `DaDoc` | `cuoc_tro_chuyen_id`, `tai_khoan_id`, `ngay_doc_den` | Cập nhật "đã xem" (đã làm, phát cho người còn lại khi đánh dấu đã xem hoặc khi trả lời lúc còn tin chưa đọc) |
| `HoiThoaiThayDoi` | `cuoc_tro_chuyen_id`, `loai_thay_doi` | Tải lại hội thoại (đã làm cho Nhóm chat: gửi mọi người còn trong nhóm khi có người vào, có người rời hoặc nhóm mới có, `loai_thay_doi` = `thanh_vien`; không gửi người đã rời. Chat 1-1: gửi cả hai bên khi tin nhắn chờ được chấp nhận, bị từ chối, hoặc mở khóa vì vừa kết bạn, `loai_thay_doi` = `trang_thai`) |
| `CuocGoiDen` | `cuoc_goi_id`, `cuoc_tro_chuyen_id`, `nguoi_goi_id`, `ten_nguoi_goi`, `loai`, `ngay_het_han` (**đã làm**, chỉ gửi người nhận) | Hỏi `GET cuoc-goi/{id}` rồi hiện màn gọi đến |
| `CuocGoiThayDoi` | `cuoc_goi_id`, `trang_thai`, `ket_qua` (**đã làm**, gửi cả hai bên) | Tắt chuông, đóng màn |

Sự kiện có thể trùng hoặc đảo thứ tự: app khử trùng theo `id` và chỉ áp thay đổi có số lớn hơn.

## 2.8. Luồng nhắn tin

### Gửi

```mermaid
sequenceDiagram
    participant A as App gửi
    participant S as API
    participant D as MySQL
    participant H as Hub
    participant W as Worker push
    A->>S: POST tin-nhan/gui (ma_tin_nhan_client)
    S->>D: đã có mã này? có thì trả tin cũ
    S->>S: kiểm thành viên, chặn, tin chờ, nhóm còn mở, file là của người gửi
    S->>D: BEGIN, SELECT hội thoại FOR UPDATE
    S->>D: thu_tu_cuoi + 1, INSERT tin, gắn tep_tin, INSERT dòng push
    S->>D: COMMIT
    S-->>A: 200 (tin, thu_tu)
    S->>H: phát TinNhanMoi
    W->>D: giành dòng push, gửi FCM
```

- Hai request cùng mã đến đồng thời: unique index chặn, bắt lỗi trùng và trả tin đã có.
- Phát SignalR sau COMMIT; lỗi phát chỉ ghi log. Sập giữa COMMIT và phát thì máy nhận lấy được khi tải bù hoặc qua push.
- Thứ tự gửi ở app: gửi lần lượt trong từng hội thoại để tin không đảo chỗ.

### Tải bù

`GET tin-nhan/hoi-thoai/{id}/thay-doi?sau=N&gioi_han=100` trả các tin có `thu_tu_thay_doi > N` và `thu_tu > thu_tu_vao`, kèm `con_nua`.
App gọi khi mở hội thoại, kết nối lại, quay lại foreground, thấy nhảy số. Danh sách hội thoại trả `thu_tu_cuoi` để app biết hội thoại nào cần tải, và `doi_phuong_doc_den` (mốc đối phương đã xem) để hiện "đã xem"; `tin_nhan_cuoi` là "Tin nhắn đã được thu hồi" khi tin cuối đã thu hồi.

### Thu hồi, đã xem, thành viên nhóm

- Thu hồi: đặt `ngay_xoa`, lấy số mới cho `thu_tu_thay_doi`, API không trả nội dung và file nữa, hủy dòng push chưa gửi.
- Đã xem: app gửi khi người dùng thật sự thấy tin, gộp tối đa một lần mỗi 2 giây; server chỉ cho mốc tiến lên, và chỉ dời khi còn tin chưa đọc nên giờ "Đã xem" không đổi khi mở lại chat cũ.
- Nhóm (**đã làm**): vào thì ghi `thu_tu_vao = thu_tu_cuoi`; bị chấm dứt thì đặt `ngay_roi` và mọi truy vấn, sự kiện, push bỏ người đó; lộ trình đóng thì từ chối ghi.
  - `NhomChatService` (BLNhanTin, qua `INhomChatLoTrinh` trong `GymBase.ModuleContracts`) đưa nhóm về khớp với lộ trình: tạo nhóm cho lộ trình nhóm (lúc tạo, hoặc lúc lộ trình đơn có thêm người), thêm PT và học viên `tham_gia`, cho rời người đã chấm dứt. Gọi lại là an toàn. BLLoTrinh gọi sau mỗi lần đổi thành viên nhưng **chưa chung transaction** (lỗi đồng bộ chỉ ghi log, lần đổi thành viên sau sẽ sửa; `FIXME(CHAT)` ở `NhomChatDongBoService`). Chặn tài khoản thì `KetNoiService` cho người bị chấm dứt rời nhóm trong cùng transaction với chấm dứt.
  - Học viên chưa trả lời lời mời chưa có dòng thành viên. Người kết thúc vì lộ trình đóng vẫn ở trong nhóm, chỉ đọc. Hai học viên chặn nhau vẫn ở chung nhóm; việc chặn chỉ cắt liên lạc riêng.
  - Gửi vào nhóm không kiểm bạn bè, chặn hay tin chờ; vẫn có giới hạn tốc độ, chống gửi trùng và gắn ảnh như chat 1-1. Thành viên và trạng thái lộ trình được đọc lại sau khi khóa dòng hội thoại. Lộ trình không còn `dang_hoat_dong` thì gửi và thu hồi trả `422 GROUP_CHAT_READ_ONLY`; đánh dấu đã xem và tắt chuông vẫn được.
  - Push của nhóm: tiêu đề là `tên người gửi · tên nhóm`, thân là nội dung cắt ngắn; người đã tắt chuông nhóm hoặc đã rời thì không có dòng push. Người rời nhóm bị hủy các dòng push chưa gửi của nhóm đó.
  - Nhóm tối đa 50 người (PT và 49 học viên): lộ trình không tạo hoặc mời quá 49 học viên (làm theo đề xuất ở phần 3, chưa được xác nhận). Lộ trình nhóm có sẵn trước khi có tính năng được tạo nhóm bằng migration `ThemNhomChatLoTrinh`.
- App Nhóm chat (**đã làm**, #78): danh sách hội thoại hiện cả nhóm (chip **Nhóm**); khung chat nhóm hiện tên người gửi lấy từ `thanh-vien` (người đã rời hiện "Thành viên cũ"), "Đã xem bởi N" dưới tin cuối của mình (bấm xem danh sách), chuông nhóm ở đầu màn và trong tờ thành viên, nhóm `chi_doc` thì thay ô nhập bằng thông báo. Sự kiện `DaDoc` cập nhật mốc từng thành viên, `HoiThoaiThayDoi` tải lại hội thoại và thành viên. Gọi nhóm trên app đã viết ở #80 (mục 2.18): khung chat nhóm có nút gọi thoại, gọi video và nút Tham gia.

## 2.9. API

| Route (dưới `/api/v1/mob`) | Việc | Hiện trạng |
| --- | --- | --- |
| `GET tin-nhan/hoi-thoai` | Danh sách, thêm phân trang và nhóm | sửa (phân trang đã làm; nhóm đã làm: `loai_cuoc_tro_chuyen`, `ten_nhom`, `lo_trinh_id`, `so_thanh_vien`, `chi_doc`, các trường `doi_phuong_*` là null) |
| `GET tin-nhan/hoi-thoai/{id}/thanh-vien` | Thành viên Nhóm chat kèm `ngay_doc_den` của từng người (ai đã xem) | đã làm |
| `GET tin-nhan/hoi-thoai/{id}/tin-nhan?truoc_thu_tu=` | Lịch sử | sửa (đang dùng `truoc_ngay`) |
| `GET tin-nhan/hoi-thoai/{id}/thay-doi` | Tải bù | mới |
| `GET tin-nhan/hoi-thoai/{id}/tep-tin?limit=&truoc_thu_tu=` | Ảnh, video chưa thu hồi, mới nhất trước, phân trang theo `thu_tu` | mới |
| `POST tin-nhan/gui` | Gửi | sửa (gắn file) |
| `POST tin-nhan/{id}/thu-hoi` | Thu hồi | đã làm |
| `POST tin-nhan/{id}/cam-xuc` | Thả, đổi, bỏ (`cam_xuc` null) cảm xúc: ❤️ 👍 😆 😮 😢 😡 | đã làm |
| `POST tin-nhan/hoi-thoai/{id}/da-doc` | Đã xem | sửa |
| `POST tin-nhan/hoi-thoai/{id}/tat-thong-bao`, `bat-thong-bao` | Chuông (lưu ở `thanh_vien_cuoc_tro_chuyen.tat_chuong`, trả `tat_thong_bao` trong hội thoại) | đã làm |
| `POST cuoc-goi` | Bắt đầu (hoặc vào cuộc nhóm đang có) | 1-1 đã làm (#73): `{cuoc_tro_chuyen_id, ma_client, loai}` |
| `POST cuoc-goi` (nhóm) | Cùng route, `cuoc_tro_chuyen_id` là Nhóm chat | đã làm (#79): nhóm đang có cuộc gọi thì vào luôn cuộc đó |
| `POST cuoc-goi/{id}/nghe`, `tu-choi`, `ket-thuc` | Điều khiển; `nghe` cũng là "Tham gia" ở gọi nhóm (không có route `tham-gia` riêng) | đã làm (1-1 và nhóm) |
| `GET cuoc-goi/dang-dien-ra?cuoc_tro_chuyen_id=` | Cuộc gọi đang diễn ra của hội thoại, để Tham gia khi lỡ chuông hoặc tắt chuông; 204 là không có | đã làm (#79) |
| `GET cuoc-goi/{id}` | Trạng thái, dùng khi mở từ push | đã làm (không cấp token) |
| `POST /webhooks/livekit` | Webhook, xác thực chữ ký, không đi qua JWT người dùng | đã làm (#74) |

## 2.10. Cuộc gọi

### Máy trạng thái

```mermaid
stateDiagram-v2
    [*] --> do_chuong
    do_chuong --> dang_goi: có người nghe
    do_chuong --> ket_thuc: từ chối, hủy, hết 30 giây
    dang_goi --> ket_thuc: tắt, mất kết nối quá 30 giây, phòng trống
    ket_thuc --> [*]
```

Mỗi chuyển trạng thái là một câu cập nhật có điều kiện, ví dụ `UPDATE ... SET trang_thai='dang_goi' WHERE Id=? AND trang_thai='do_chuong'`.
0 dòng nghĩa là đã bị người khác xử lý: hai máy cùng bấm nghe, hoặc người gọi hủy đúng lúc người nhận nghe, đều chỉ một bên thắng.

### Luồng

```mermaid
sequenceDiagram
    participant A as Người gọi
    participant S as API
    participant B as Người nhận
    participant L as LiveKit
    A->>S: POST cuoc-goi
    S->>S: quyền, bận, tạo cuoc_goi (do_chuong)
    S->>L: tạo phòng (max_participants, empty_timeout)
    S-->>A: token
    A->>L: connect
    S->>B: CuocGoiDen + FCM data ưu tiên cao
    B->>S: POST nghe
    S->>S: do_chuong → dang_goi
    S-->>B: token
    B->>L: connect
    S->>B: thiết bị khác: tắt chuông
    L->>S: webhook participant_joined / left
    A->>S: POST ket-thuc
    S->>L: xóa phòng
    S->>S: ket_qua, thời lượng, tin_nhan loại cuoc_goi
```

### Đã làm cho gọi 1-1 (backend, #73)

- `CuocGoiService` (`BLCuocGoi`) giữ máy trạng thái; mỗi chuyển trạng thái là một câu UPDATE có điều kiện (`DLChuyenDangGoiAsync`, `DLKetThucAsync`) và khóa dòng hội thoại trước, cùng khóa với việc gửi tin. Hai máy cùng bấm nghe thì máy thua nhận `409 CALL_STATE_CONFLICT`; nghe khi đang ở cuộc gọi khác thì `409 CALL_BUSY` và cuộc gọi vẫn đổ chuông.
- Gọi được khi là chat 1-1 đã chấp nhận (không phải tin chờ) và không ai chặn ai (`422 CALL_NOT_ALLOWED`, `403 USER_BLOCKED`). `ma_client` chống tạo trùng khi bấm gọi lại.
- Người nhận đang ở hoặc đang được đổ chuông ở cuộc khác: tạo cuộc đã kết thúc `ban`, không có phòng, có dòng "Máy bận" trong khung chat. Người nhận đang gọi mình (đổ chuông) thì cuộc của mình gộp vào cuộc đó và vào phòng luôn.
- `CuocGoiWorker` (chu kỳ 5 giây) gọi `BLXuLyQuaHanAsync`: quá `ngay_het_han` (30 giây) mà chưa ai nghe thì thành `nho`; nghe sau hạn dù worker chưa chạy cũng bị từ chối.
- Kết thúc ghi một dòng `tin_nhan` loại `cuoc_goi` (`TinNhanCuocGoiService` trong `BLNhanTin`, cùng transaction), ví dụ "Cuộc gọi video 5 phút", "Cuộc gọi nhỡ", "Máy bận"; sau COMMIT phát `TinNhanMoi` cho hai người và đóng phòng. Dòng cuộc gọi không thu hồi được. Các trường enum của `CuocGoiDto` là chuỗi snake_case.
- Giới hạn bắt đầu gọi: 5 cuộc trong 60 giây theo tài khoản (`CuocGoi:GioiHanGoiMoiCuaSo`, `CuaSoGiay`), vượt thì `429 CALL_RATE_LIMITED`.
- Phòng gọi nằm sau `IPhongGoi` (`GymBase.ModuleContracts`), test dùng `FakePhongGoi`. Hiện thực `LiveKitPhongGoi` ký token JWT HS256 tại chỗ (chỉ `roomJoin` đúng một phòng, hạn `CuocGoi:HanTokenGiay` = 300 giây) và gọi `DeleteRoom` khi kết thúc; chưa cấu hình mục `LiveKit` thì dùng `PhongGoiTam` (token rỗng). Đã thử với LiveKit thật trên máy dev (mục 2.15). Phòng LiveKit tự tạo khi người đầu vào, không giới hạn người và `empty_timeout` mặc định: `TODO(CALL)` tạo phòng tường minh (`CreateRoom`).
- Chuông (sự kiện và push) đã làm ở #75, xem mục 2.11. Gọi nhóm đã làm ở #79, xem bên dưới.

### Đã làm cho gọi nhóm (backend, #79)

- Cùng `CuocGoiService` (`CuocGoiService.Nhom.cs`) và cùng unique index "một cuộc gọi sống mỗi hội thoại". `POST cuoc-goi` với hội thoại nhóm: nhóm chưa có cuộc gọi thì tạo (`do_chuong`); đang có thì người bấm vào luôn cuộc đó (cuộc cũ hết hạn đổ chuông mà worker chưa đóng thì đóng thành nhỡ rồi gọi mới). Nhóm đã đóng (lộ trình kết thúc) thì `422 GROUP_CHAT_READ_ONLY`; không phải thành viên thì `403`.
- Chỉ người được đổ chuông có dòng `cuoc_goi_thanh_vien` lúc bắt đầu: mọi thành viên trừ người gọi, người tắt chuông nhóm (`tat_chuong`) và người đang ở (da_vao) cuộc gọi khác. Người có dòng nhận `CuocGoiDen` và FCM data ưu tiên cao (một truy vấn thiết bị, gửi song song tối đa 16 tin). Request chỉ chờ tối đa `CuocGoi:ChoPhatChuongToiDaGiay` (5) giây cho FCM, hết giờ thì bỏ phần chưa gửi.
- `nghe` là Tham gia: mọi thành viên nhóm vào được khi cuộc gọi còn diễn ra, kể cả người đã nhỡ, từ chối, tắt chuông (chưa có dòng, dòng được tạo lúc vào) hoặc đã rời. Người đầu tiên khác người gọi vào thì cuộc gọi sang `dang_goi`, chuông dừng (người còn đổ chuông thành `nho`, nhận tin tắt chuông). Máy khác của cùng người vào thì cấp lại token (LiveKit đẩy máy cũ ra).
- Số người tối đa kiểm tra trong transaction đã khóa dòng hội thoại: video 8 (`CuocGoi:NguoiToiDaGoiVideoNhom`), thoại 20 (`NguoiToiDaGoiThoaiNhom`, chưa được xác nhận); đủ người thì `409 CALL_FULL`. Người đã ở trong bấm lại thì chỉ cấp lại token.
- `tu-choi` chỉ làm người đó thôi đổ chuông (`tu_choi`), cuộc gọi vẫn tiếp tục. `ket-thuc`: người gọi khi còn đổ chuông là hủy (cuộc gọi `huy`); khi đang nói là rời cuộc gọi, người cuối rời thì cuộc gọi kết thúc `hoan_thanh` (một dòng chat "Cuộc gọi thoại 5 phút"). Không ai vào sau 30 giây thì worker chuyển `nho` như gọi 1-1.
- Mất kết nối quá 30 giây (`BLXuLyMatKetNoiAsync`): gọi nhóm chỉ cho người đó rời, không kết thúc cả cuộc. `room_finished` và đối chiếu phòng vẫn kết thúc cả cuộc.
- Bị loại khỏi nhóm (chấm dứt khỏi lộ trình) hoặc chặn PT: `NhomChatService` và `KetNoiService` gọi `ICuocGoiDongKhiChan.BLDuoiKhiRoiNhomAsync` sau COMMIT: `RemoveParticipant`, người đó rời cuộc gọi (người cuối rời thì cuộc gọi kết thúc), nhận tin tắt chuông. Hai học viên chặn nhau vẫn ở chung nhóm và cuộc gọi nhóm, nên chặn 1-1 (`BLDongKhiChanAsync`) chỉ đóng cuộc gọi 1-1.
- `CuocGoiThayDoi` gửi cho mọi thành viên nhóm (cả người không được đổ chuông) và mọi người trong cuộc gọi; FCM tắt chuông chỉ gửi tới người đã được đổ chuông, và bỏ qua khi cuộc gọi đã nói chuyện rồi mới kết thúc (chuông đã tắt từ lúc có người nghe).
- Chưa làm: `TODO(CALL)` tin thông báo thường "nhóm đang gọi" cho người tắt chuông hoặc đang ở cuộc gọi khác (mục 3, hiện họ thấy cuộc gọi qua `GET cuoc-goi/dang-dien-ra`); `TODO(CALL)` tắt chuông ở máy khác của người vừa từ chối. Đã thử đuổi người và giới hạn người với LiveKit thật (mục 2.15); chưa thử trên máy thật hay VPS (#64, #81).

### Đã làm cho webhook, mất kết nối, đối chiếu phòng và chặn (backend, #74)

- `POST /webhooks/livekit` (`AllowAnonymous`, ngoài tiền tố `/api/v1`): `LiveKitWebhook.XacThuc` kiểm JWT HS256 ở header `Authorization` (khóa API, hạn, băm `sha256` của thân); sai hoặc chưa cấu hình `LiveKit` thì 401. Sự kiện không liên quan hoặc phòng không phải Guid thì bỏ qua và trả 200.
- `LiveKitWebhookService` xử lý theo trạng thái hiện tại trong MySQL: `participant_left` chỉ ghi `mat_ket_noi_luc` (giữ mốc đầu khi gửi trùng, chỉ khi cuộc còn `dang_goi` và người đó còn `da_vao`); `participant_joined` xóa mốc; `room_finished` kết thúc cuộc (`hoan_thanh`, hoặc `huy` nếu còn đổ chuông). Cuộc đã kết thúc thì mọi sự kiện bị bỏ qua nên gửi trùng, đảo thứ tự không tạo dòng chat thứ hai.
- `CuocGoiDoiChieuService.BLXuLyMatKetNoiAsync`: mốc mất kết nối quá `CuocGoi:MatKetNoiToiDaGiay` (30) thì kết thúc `hoan_thanh`; trước đó hỏi LiveKit người đó có đang ở phòng không (phòng ngừa `participant_left` cũ đến sau lần nối lại) và nếu có thì chỉ xóa mốc.
- `BLDoiChieuPhongAsync`, mỗi `CuocGoi:ChuKyDoiChieuGiay` (30) giây: cuộc `dang_goi` không còn phòng ở LiveKit (sau `ChoPhongXuatHienGiay` = 60 giây kể từ lúc bắt đầu nói, vì LiveKit chỉ tạo phòng khi người đầu vào) thì kết thúc; phòng của cuộc đã kết thúc thì `DeleteRoom`; phòng không phải của cuộc nào thì bỏ qua. Chạy trong `CuocGoiWorker`; bản `PhongGoiTam` (`DoiChieuDuoc = false`) không đối chiếu.
- LiveKit không trả lời `SoLanLoiLiveKitDongCuocGoi` (3) lần đối chiếu liên tiếp thì mọi cuộc `dang_goi` kết thúc với `ket_qua = loi` (dòng "Cuộc gọi bị lỗi"). Chat không đi qua LiveKit nên không ảnh hưởng.
- Chặn tài khoản: `KetNoiService.BLChanTaiKhoanAsync` gọi `ICuocGoiDongKhiChan` sau COMMIT; cuộc gọi sống giữa hai người bị đuổi người bị chặn (`RemoveParticipant`) rồi kết thúc. Lỗi ở bước này chỉ ghi log.
- `IPhongGoi` có thêm `LayDanhSachPhongAsync`, `LayNguoiTrongPhongAsync`, `DuoiKhoiPhongAsync` (Twirp `ListRooms`, `ListParticipants`, `RemoveParticipant`); đã thử với LiveKit thật (mục 2.15). `participant_joined` của người không còn là "đã vào" của cuộc gọi sống (bị chặn, bị loại khỏi nhóm, cuộc đã kết thúc) làm API gọi `RemoveParticipant` ngay, vì token vào phòng không thu hồi được và còn hạn tới `HanTokenGiay`.

### Token và phòng

- Phòng = `cuoc_goi.Id`; identity = `tai_khoan_id` (một tài khoản vào bằng máy thứ hai thì máy cũ bị đẩy ra).
- Token chỉ có quyền `roomJoin` đúng phòng đó, hạn ngắn (đề xuất 5 phút, chỉ cần lúc vào). Khóa bí mật LiveKit không bao giờ xuống app.
- Bị chặn hoặc loại khỏi nhóm: API gọi `RemoveParticipant`.

### Thời gian chờ và đối chiếu

| Tình huống | Xử lý |
| --- | --- |
| 30 giây không ai nghe | Worker (chu kỳ 5 giây) chuyển `ket_thuc`, `nho` |
| Webhook `participant_left` ngoài ý muốn | Ghi `mat_ket_noi_luc`; SDK tự nối lại; quá 30 giây thì kết thúc |
| Webhook rớt | Mỗi 30 giây, worker so cuộc gọi đang sống với danh sách phòng của LiveKit và đóng phần lệch |
| Webhook đến trùng, đảo thứ tự | Xử lý idempotent theo trạng thái hiện tại |

Đổi Wi-Fi sang 4G: SDK LiveKit thực hiện ICE restart, người dùng chỉ thấy khựng vài giây.

### Chất lượng

Opus cho thoại; video bật simulcast để SFU gửi lớp thấp cho máy mạng yếu hoặc ô nhỏ; bật adaptive stream và dynacast để không gửi lớp không ai xem.

## 2.11. Push và đổ chuông

| | Tin nhắn | Cuộc gọi |
| --- | --- | --- |
| Đường đi | outbox, worker | gửi ngay trong luồng tạo cuộc gọi |
| Loại FCM | notification + data | data, ưu tiên cao |
| TTL | vài ngày | ~30 giây |
| Gộp | theo hội thoại | theo `cuoc_goi_id` |
| Nội dung | tên người gửi, nội dung (cắt ~200 ký tự) | `cuoc_goi_id`, tên người gọi, loại |

- Dùng FCM trực tiếp như ADR-2. Hội thoại tắt chuông thì không tạo dòng push; app đang mở đúng hội thoại thì không hiện.
- App nhận chuông phải gọi `GET cuoc-goi/{id}` trước khi cho nghe, tránh nghe cuộc đã hủy.
- Android: màn gọi đến cần module native, `USE_FULL_SCREEN_INTENT` (14+), `POST_NOTIFICATIONS`, foreground service loại phoneCall/microphone/camera.
- FCM hạ ưu tiên nếu tin ưu tiên cao không dẫn tới thông báo nhìn thấy được, nên mỗi tin gọi phải hiện gì đó.
- **Đã làm (#75):** `IChuongGoi` (`ModuleContracts/CuocGoi`) do `ChuongGoiService` (`BLThongBao`) hiện thực qua `IPushSender`. `CuocGoiService` gọi sau COMMIT, không qua `thong_bao` và worker.
  - Bắt đầu gọi (cuộc mới đang đổ chuông, sau khi người gọi đã có phòng): phát `CuocGoiDen` và gửi FCM data ưu tiên cao (`loai_thong_bao = cuoc_goi`; data có `cuoc_goi_id`, `nguoi_goi_id`, `ten_nguoi_goi`, `loai`, `het_han` là giây Unix) tới mọi thiết bị đang hoạt động của người nhận, song song; TTL là phần còn lại của hạn đổ chuông (tối thiểu 1 giây); gộp theo `cuoc_goi:{id}`. Gọi lại cùng `ma_client` hoặc báo bận thì không đổ chuông.
  - Nghe, từ chối, hủy, hết hạn (worker), kết thúc hệ thống (webhook, chặn, đối chiếu), cuộc cũ quá hạn bị đóng khi gọi mới, người nhận gọi ngược vào cuộc đang đổ chuông: phát `CuocGoiThayDoi` cho cả hai bên và FCM data `cuoc_goi_thay_doi` (`cuoc_goi_id`, `trang_thai`, `ket_qua`) tới mọi máy người nhận để tắt chuông kể cả máy đã tắt app. Máy vừa nghe cũng nhận tin này nên app bỏ qua khi cuộc gọi đã là của mình. Nghe trùng thiết bị hoặc thua cuộc đua (409) không phát gì.
  - Cuộc gọi thành `nho` thì ngoài tin tắt chuông còn tạo thông báo qua `IThongBaoTao` (`TinNhanCuocGoiService.BLBaoCuocGoiNhoAsync`): loại `tin_nhan`, tiêu đề là tên người gọi (kèm tên nhóm), thân "Cuộc gọi thoại nhỡ" hoặc "Cuộc gọi video nhỡ", bấm vào mở khung chat. Mỗi cuộc một lần (`cuoc_goi_nho:{id}`), bỏ qua người tắt chuông hội thoại. Từ chối, hủy, máy bận thì không báo.
  - Lỗi từng thiết bị chỉ ghi log; token chết (`UNREGISTERED`) thì gỡ token. Lỗi phát không làm hỏng cuộc gọi: người nhận vẫn có `GET cuoc-goi/{id}`.
  - Tin chỉ có `data` (không `notification`): Android `priority = HIGH` kèm `ttl`; iOS gửi dạng nền (`content-available`). iOS đổ chuông khi tắt app cần PushKit/CallKit, chưa làm (`TODO(CALL)` ở `FcmPushSender`).
  - **Chưa thử trên máy thật** (#64): chuông khi tắt app, độ ổn định theo hãng máy. Kiểm thử dùng FCM giả (`FakePushSender`), `FakeChuongGoi` và bộ phát giả (`FakeRealtimePublisher`).
- Thư viện màn gọi đến đã chọn: `expo-callkit-telecom` (#76, lý do ở mục 2.17). Vì vậy FCM data của chuông có thêm `messageType = incomingCall` kèm JSON `incomingCall` (`eventId` và `serverCallId` là `cuoc_goi_id`, `hasVideo`, `startedAt`, `caller {id, displayName}`), và tin tắt chuông có `messageType = callEnded` kèm JSON `callEnded` (`eventId` mới mỗi tin, `serverCallId`, `reason`: `answeredElsewhere` khi có máy nghe, `declinedElsewhere`, `unanswered` khi nhỡ, `failed`, còn lại `remoteEnded`). Service FCM native của thư viện đọc hai kiểu tin này trước khi JS chạy. `POST cuoc-goi/{id}/nghe` nhận thêm `ma_thiet_bi` (mã đã gửi ở `PUT thiet-bi`) để tin `answeredElsewhere` bỏ qua đúng máy vừa nghe, nếu không nó cắt luôn cuộc gọi của máy đó.

## 2.12. Sự cố

| Sự cố | Hệ quả | Cơ chế |
| --- | --- | --- |
| App mất mạng khi gửi | Tin ở trạng thái chờ | Gửi lại cùng mã |
| SignalR rớt | Trễ | Reconnect, tải bù |
| API khởi động lại | Mất kết nối vài giây | Dữ liệu ở DB; media LiveKit vẫn chạy; lùi ngẫu nhiên khi nối lại |
| MySQL chết | Không gửi, không gọi mới | Trả lỗi, app giữ tin; backup và binlog |
| LiveKit chết | Đứt cuộc gọi | Worker đóng cuộc gọi `loi`; chat không ảnh hưởng |
| FCM lỗi | Push trễ | Retry theo phân loại lỗi; chuông quá hạn bỏ |
| VPS chết | Dừng toàn bộ | Chấp nhận (NF6) |

## 2.13. Bảo mật

| Rủi ro | Chặn bằng |
| --- | --- |
| Đọc hội thoại người khác | Mọi route và sự kiện kiểm thành viên ở server |
| Chen vào cuộc gọi | Token một phòng, hạn ngắn |
| Giả webhook | Xác thực chữ ký của LiveKit |
| Spam tin, spam chuông | Rate limit, tin chờ giới hạn một tin, chặn, tắt chuông |
| Lộ token trong log | Ẩn query `access_token` |
| Còn kết nối sau đăng xuất | Hủy kết nối khi thu hồi phiên, gỡ push token |
| TURN bị lợi dụng | TURN tích hợp chỉ cấp cho người đã có token phòng |

Không mã hóa đầu cuối: làm E2EE cho chat kéo theo quản lý khóa, đồng bộ nhiều máy và mất khả năng xử lý báo cáo vi phạm phía server.

## 2.14. Triển khai

- Thêm service `livekit` vào `deploy/production/compose.yml`, dùng host network cho dải UDP; khóa trong `.env`.
- nginx: `location /hubs/` đã có `Upgrade`, `Connection`, `proxy_read_timeout` 1 giờ, và access log che giá trị `access_token` (`deploy/production/nginx/templates/default.conf.template`). `error_log` của nginx ghi nguyên request kèm `access_token` khi upstream lỗi (mức `error`) và không che được, nên `location /hubs/` đặt `error_log` mức `crit` để không ghi các dòng đó; lỗi upstream của hub chỉ còn thấy qua access log (502/504) và log của API. Không đặt `error_log` của location này xuống `error`, `info` hay `debug`. **Giới hạn xác thực:** `ValidateSessionAsync` (kiểm phiên còn hiệu lực) chỉ chạy lúc kết nối hub; sau khi người dùng đăng xuất hoặc tài khoản bị khóa, kết nối đang mở vẫn nhận sự kiện cho đến khi access token hết hạn (15 phút) hoặc kết nối đứt. Còn lại: thêm tên miền con cho signaling LiveKit.
- Cổng (kiểm lại với bản cài): 7881/TCP, 3478/UDP, 50000–60000/UDP.
- **TURN trên 443:** UDP 443 dùng được vì nginx chỉ giữ TCP 443. TURN/TLS trên TCP 443 thì đụng nginx; phải dùng IP thứ hai hoặc chia theo SNI. Không làm thì mạng chỉ cho TCP 443 không gọi được.
- Deploy lại API không làm đứt media; đừng khởi động lại LiveKit giờ cao điểm.

## 2.15. Theo dõi và kiểm thử

**Số đo:** kết nối đang mở; tin/giây; độ trễ gửi p95; tuổi dòng push cũ nhất (**cảnh báo sớm nhất khi worker không kịp**); push lỗi; cuộc gọi đang sống, tỉ lệ nối thành công, tỉ lệ `loi`; băng thông và CPU của VPS.

| Kiểm thử | Nội dung |
| --- | --- |
| Unit, integration | Cấp số đồng thời, gửi trùng, máy trạng thái, quyền nhóm (repository trong bộ nhớ, chạy mặc định) |
| LiveKit thật | `tests/Integration/.../LiveKit/`, `LiveKitFact`, `Trait("Category","LiveKit")`; cần LiveKit server, MySQL thật và client node (xem "Cách chạy" bên dưới); bị bỏ qua khi thiếu biến môi trường |
| MySQL 8.4 thật | `tests/Integration/.../MySql/`, đánh dấu `MySqlFact` và `Trait("Category","MySql")`; bị bỏ qua khi không có biến môi trường `GYMBASE_TEST_MYSQL` (chuỗi kết nối tới một DB dùng một lần, tự áp migration). Chạy: `docker run -d -e MYSQL_ROOT_PASSWORD=<mk> -e MYSQL_DATABASE=gymbase_test -p 127.0.0.1:3307:3306 mysql:8.4`, đặt `GYMBASE_TEST_MYSQL="Server=127.0.0.1;Port=3307;Database=gymbase_test;User=root;Password=<mk>"`, rồi `dotnet test tests/Integration/GymBase.IntegrationTests --filter Category=MySql` |
| Tải chat | 1.000 kết nối, 50 tin/giây trong 30 phút; khởi động lại API giữa chừng, đối chiếu không mất tin |
| Tải gọi | `lk load-test` theo kịch bản hỗn hợp ở 2.2, chạy từ máy khác |
| Máy thật | 4G và Wi-Fi, đổi mạng giữa cuộc, app đã tắt, Xiaomi hoặc Oppo |

## 2.16. Thứ tự làm và rủi ro

| Bước | Việc | Xong khi |
| --- | --- | --- |
| 1 | Làm thử: LiveKit trên VPS, chuông khi tắt app | Hai máy thật gọi được; đo băng thông một cuộc |
| 2 | Chat 1-1 realtime, sửa 3 điểm nghẽn đầu và rate limit | Đạt bài tải chat |
| 3 | Gọi 1-1 | Đủ tình huống mục 1.7 |
| 4 | Chat nhóm | Thành viên đổi theo lộ trình (backend đã làm, #77; app đã làm, #78) |
| 5 | Gọi nhóm | 8 người video, đạt bài tải gọi |

**Đã kiểm trên MySQL 8.4 thật (10/12/2026, container `mysql:8.4`)**, chưa có số đo tải:

- Migration: áp toàn bộ lên DB trống (21 migration); `Down` rồi `Up` lại `ThemCuocGoi` và `ThemNhomChatLoTrinh` đều chạy; cột sinh `tai_khoan_dang_noi`, `cuoc_tro_chuyen_song` (VIRTUAL) cùng unique index và FK đúng như thiết kế. Phần backfill của `ThemNhomChatLoTrinh` thử với dữ liệu lộ trình nhóm (tên dài hơn 120 ký tự bị cắt, học viên `cho_chap_nhan` không vào nhóm); `Down` xóa nhóm cùng thành viên. MySQL không rollback DDL: migration hỏng giữa chừng để lại cột đã thêm, phải dọn tay trước khi chạy lại.
- Truy vấn: `DLSetMatKetNoiAsync` (`Set.Any(...)` trong `ExecuteUpdate`) dịch được và giữ mốc đầu; các `UPDATE` có điều kiện của cuộc gọi trả đúng số dòng; lọc `thu_tu_vao` khi đếm chưa đọc của Nhóm chat đúng.
- Tranh chấp (HTTP song song, mỗi tình huống lặp 8 vòng): hai máy cùng nghe thì một thắng, máy kia 409 `CALL_STATE_CONFLICT`; nghe và từ chối cùng lúc chỉ một bên thắng; hai người gọi nhau cùng lúc thành một cuộc; hai cuộc gọi song song của một người thì một cuộc `CALL_BUSY` và giao dịch bên thua rollback sạch; gọi nhóm cùng lúc chỉ một cuộc một nhóm; nghe khi đã ở cuộc khác rollback cả bước sang `dang_goi`; chat: hai người nhắn đầu tiên cùng lúc, gửi trùng mã song song.
- Lỗi tìm thấy và đã sửa: hai tin đầu tiên khác mã gửi cùng lúc khi chưa có hội thoại đôi làm một request nhận 409 (nay chạy lại một lần, commit 2aed48d).
- Chưa kiểm trên MySQL thật: worker chạy nền (`CuocGoiWorker` tự chạy; các bài LiveKit bên dưới gọi thẳng từng lượt xử lý), push outbox dưới tải, tải.

**Đã kiểm với LiveKit server 1.13 thật chạy local (10/12/2026)**, `LiveKitPhongGoi` thật thay `FakePhongGoi`, MySQL 8.4 thật, client node (`@livekit/rtc-node`) vào phòng thay điện thoại. Mã: `tests/Integration/.../LiveKit/`, `Trait("Category","LiveKit")`, bị bỏ qua khi thiếu biến môi trường (`dotnet test` mặc định vẫn xanh). 18 bài, đều qua:

- Token: `iss`, `sub` (identity), `room` đúng, chỉ `roomJoin` (không `roomAdmin`/`roomCreate`/`roomList`), hạn đúng `HanTokenGiay`; LiveKit cho vào. Token ký sai khóa hoặc hết hạn bị từ chối. Token vào phòng và token quản trị của phòng A không dùng được để liệt kê, đuổi hay xóa phòng (401/403).
- Twirp `ListRooms`, `ListParticipants`, `RemoveParticipant`, `DeleteRoom` khớp server thật: phòng, người, phòng không có, người không có đều không ném lỗi; đuổi thì client bị ngắt (`PARTICIPANT_REMOVED`); đóng phòng đẩy mọi người ra; phòng tên không phải Guid bị bỏ qua. Khóa API sai thì `HttpRequestException`.
- Webhook thật gọi `POST /webhooks/livekit`: header `Authorization` là JWT thô (không có `Bearer`), `Content-Type: application/webhook+json`, thân JSON `event`, `room.name`, `participant.identity`, `createdAt` là chuỗi số giây; API chấp nhận (200), thân bị sửa hoặc thiếu header thì 401, `room_started` bị bỏ qua. Thân thật của `participant_left` có `disconnectReason` (`CLIENT_INITIATED`, `CONNECTION_TIMEOUT`) mà code không dùng.
- Mất kết nối: rời đàng hoàng thì `participant_left` đến ngay, ghi mốc, quá `MatKetNoiToiDaGiay` (thử với 3 giây) thì cuộc kết thúc `hoan_thanh` và phòng đóng. **Đứt đột ngột (giết tiến trình) thì LiveKit chỉ báo `participant_left` (`CONNECTION_TIMEOUT`) sau khoảng 21 giây**, nên với cấu hình mặc định cuộc gọi kết thúc sau chừng 51 giây (21 + 30). Nối lại bằng token cũ trước hạn: `participant_joined` xóa mốc, cuộc gọi tiếp tục. Mốc cũ mà người vẫn ở trong phòng thì chỉ xóa mốc.
- Hai bên cùng rời: LiveKit gửi `room_finished` (`ROOM_END_IDLE_TIMEOUT`) sau `departure_timeout` (mặc định 20 giây) và cuộc gọi kết thúc không cần worker; người gọi vào phòng rồi rớt khi còn đổ chuông thì cuộc thành `huy`.
- Đối chiếu phòng: cuộc `dang_goi` có người trong phòng được giữ; không có phòng sau `ChoPhongXuatHienGiay` thì đóng (`hoan_thanh`); phòng của cuộc đã kết thúc bị `DeleteRoom` và người trong đó bị đẩy ra; phòng không thuộc cuộc nào (Guid lạ hay tên lạ) không bị đụng. Dừng container LiveKit: lượt thứ 3 thì cuộc đang nói đóng `loi`, hai lượt đầu giữ nguyên; bật lại thì một lượt thành công đặt lại bộ đếm.
- Gọi nhóm: người thứ 4 (giới hạn 3 khi thử) bị API từ chối `409 CALL_FULL`; phòng LiveKit không giới hạn người nên token ký tay vẫn vào được, và webhook `participant_joined` làm API đuổi ngay (xem lỗi bên dưới). Loại người khỏi nhóm (gọi `BLDuoiKhiRoiNhomAsync` như `NhomChatService` và `KetNoiService` làm) thì người đó bị ngắt, những người còn lại vẫn nói; chặn qua HTTP giữa cuộc gọi 1-1 thì cuộc đóng và người bị chặn bị ngắt.
- **Lỗi tìm thấy và đã sửa:** token vào phòng không thu hồi được nên người vừa bị chặn hoặc loại khỏi nhóm nối lại được bằng đúng token cũ (tới 300 giây), và phòng của cuộc đã kết thúc sống lại. Nay `participant_joined` của người không còn "đã vào" của một cuộc đang sống thì API gọi `RemoveParticipant` ngay (có unit test).
- Chưa kiểm được với LiveKit thật: ICE/media qua NAT, TURN, 4G và Wi-Fi, đổi mạng, chuông khi tắt app (cần máy thật); LiveKit trên VPS (TLS, `webhook.urls` thật, #81); tải; chưa tạo phòng tường minh (`CreateRoom`).

Cách chạy: (1) tạo file cấu hình LiveKit có khóa (bí mật từ 32 ký tự) và webhook trỏ về máy chạy test:
`keys: {<key>: <secret>}`, `webhook: {api_key: <key>, urls: ["http://<ip>:<cổng>/webhooks/livekit"]}`, rồi `docker run -d --name gymbase-test-livekit -p 127.0.0.1:7880:7880 -p 127.0.0.1:7881:7881 -v <file>:/livekit.yaml:ro livekit/livekit-server --config /livekit.yaml --bind 0.0.0.0` (với mạng bridge mặc định, `<ip>` là gateway Docker, thường `172.17.0.1`); (2) `npm i @livekit/rtc-node` ở một thư mục tạm; (3) dựng MySQL như trên; (4) đặt `GYMBASE_TEST_LIVEKIT=ws://127.0.0.1:7880`, `GYMBASE_TEST_LIVEKIT_KEY`, `GYMBASE_TEST_LIVEKIT_SECRET`, `GYMBASE_TEST_LIVEKIT_WEBHOOK=<ip>:<cổng>` (địa chỉ test lắng nghe webhook), `GYMBASE_TEST_LIVEKIT_NODE_MODULES=<thư mục tạm>/node_modules`, `GYMBASE_TEST_MYSQL`, và `GYMBASE_TEST_LIVEKIT_CONTAINER=gymbase-test-livekit` để chạy thêm bài dừng LiveKit; (5) `dotnet test tests/Integration/GymBase.IntegrationTests --filter Category=LiveKit` (khoảng 1,5 phút). Xong thì `docker rm -f` hai container.

Rủi ro: chuông không ổn định theo hãng máy; thư viện màn gọi; TURN; băng thông và lưu lượng VPS vượt gói.

## 2.17. App gọi 1-1 (#76)

**Trạng thái:** đã viết và test phần logic (Jest, bản giả của API, hệ điều hành và LiveKit); build được APK debug Android (`gradlew :app:assembleDebug`, arm64) nhưng **chưa chạy trên máy thật** nên chưa đạt tiêu chí "đủ tình huống mục 1.7 trên máy thật", "chuông khi tắt app" và "đổi Wi-Fi sang 4G". Mã nằm ở `apps/mobile/src/features/cuoc-goi`.

### Thư viện đã chọn và lý do

| Việc | Thư viện | Lý do |
| --- | --- | --- |
| Truyền thoại, video | `livekit-client` 2.x, `@livekit/react-native` 3.x, `@livekit/react-native-webrtc` 150.x, plugin `@livekit/react-native-expo-plugin` | Khớp SFU đã chọn (ADR-5); LiveKit có hướng dẫn chính thức cho Expo qua dev build |
| Màn gọi đến và chuông khi tắt app | `expo-callkit-telecom` 1.x (CallKit trên iOS, Jetpack Core-Telecom trên Android) | Service FCM native của nó đọc push data và báo cuộc gọi cho hệ điều hành **trước khi JS chạy**, nên chuông khi tắt app không cần JS nền; có config plugin Expo, sự kiện nghe, từ chối, tắt tiếng, tắt cuộc gọi từ server (`callEnded`), và phối hợp phiên âm thanh với WebRTC của LiveKit; là cách làm của Android hiện đại (Core-Telecom, ConnectionService do hệ điều hành quản lý, được ưu tiên khi hãng máy chặn nền) |
| Cấu hình quyền | `@config-plugins/react-native-webrtc` | Quyền micro, camera cho WebRTC |

Đã loại: `react-native-callkeep` (ConnectionService cũ, ít bảo trì, không có plugin Expo, phải tự viết phần nhận FCM khi tắt app); notifee với full-screen intent (không còn bảo trì từ 12/2024, phải tự viết nhận FCM nền và tự quản lý âm thanh, chuông, giữ tiến trình sống); `expo-notifications` một mình (không có full-screen intent, không đổ chuông khi tắt app).

Rủi ro của lựa chọn: `expo-callkit-telecom` mới ra bản 1.0 (10/2026), một người bảo trì; phải kiểm trên Xiaomi, Oppo thật. Nếu không đạt, phương án lùi là `react-native-callkeep` (đổi lớp `services/he-thong-cuoc-goi.ts`, backend giữ nguyên các khóa riêng `cuoc_goi_id`...). App **bắt buộc dev client** (đã có `expo-dev-client`; phần gọi không chạy trong Expo Go) và phải prebuild lại.

### Cấu trúc

- `logic/bo-dieu-khien.ts`: máy trạng thái (`khong`, `dang_goi_di`, `do_chuong_den`, `dang_nghe`, `dang_noi`, `ket_thuc`) nối API, sự kiện server, màn hệ thống và phòng LiveKit; mọi thứ bên ngoài đi qua `Deps` nên test bằng bản giả (`__tests__/cuoc-goi-bo-dieu-khien.test.ts`).
- `services/phong-livekit.ts`: phòng LiveKit; `services/he-thong-cuoc-goi.ts`: cầu nối `expo-callkit-telecom`; `services/quyen.ts`: quyền micro, camera.
- `cuoc-goi-sync.tsx` (trong nhóm đã đăng nhập): đăng ký sự kiện hệ thống, mở và đóng màn `cuoc-goi`, báo lỗi; `screens/man-goi-screen.tsx`: màn đang gọi.
- `TinNhanRealtimeSync` nối `CuocGoiDen` và `CuocGoiThayDoi` vào bộ điều khiển và đối chiếu với server mỗi lần nối lại realtime.
- Khung chat: nút gọi thoại, gọi video ở đầu màn (chỉ khi hội thoại đã chấp nhận và không bị chặn); dòng `cuoc_goi` hiện căn giữa kèm biểu tượng, đỏ khi nhỡ, từ chối, hủy, bận, lỗi.

### Luồng

- **Gọi đi:** xin quyền, `POST cuoc-goi`, báo hệ thống có cuộc gọi đi (giữ tiến trình sống, trước khi mở micro, camera), vào phòng bằng token, mở màn gọi. `CuocGoiThayDoi` `dang_goi` thì bắt đầu đếm giờ; `ket_thuc` thì hiện kết quả 2,5 giây ("Máy bận", "Không trả lời"...) rồi đóng. Người nhận bận: API trả cuộc đã kết thúc `ban`, không vào phòng. Không vào được phòng thì app hủy cuộc gọi.
- **Gọi đến:** hai đường tới cùng một chỗ. Khi tắt app hoặc nền, FCM data `incomingCall` được service native báo cho hệ điều hành, hiện màn gọi đến toàn màn hình; khi app đang mở, `CuocGoiDen` qua SignalR làm app hỏi `GET cuoc-goi/{id}` (chỉ hiện khi còn `do_chuong`) rồi nhờ hệ thống hiện cùng màn đó. Một cuộc gọi hiện một lần dù nhận cả hai đường (khử trùng theo `cuoc_goi_id`). Bấm **Nghe**: `POST nghe` kèm `ma_thiet_bi`, vào phòng, rồi báo hệ thống đã nối; lỗi (đã bị máy khác nghe, 409) thì hệ thống báo cuộc gọi không nối được. **Từ chối** và **kết thúc** trên màn hệ thống gọi `tu-choi` hoặc `ket-thuc`. Máy khác nghe, người gọi hủy, hết giờ: server gửi `callEnded` (native) và `CuocGoiThayDoi` (app đang mở) để tắt chuông.
- **Màn gọi đến trong app (Android):** khi app đang mở, `ManGoiDen` hiện thêm nút Nghe và Từ chối, vì OPPO, realme, Xiaomi, vivo, Huawei tắt sẵn biểu ngữ của app mới cài nên thông báo cuộc gọi chỉ còn một biểu tượng nhỏ. Nút Nghe đi qua `answerCall` của thư viện nên cùng luồng với nút của hệ điều hành. App ở nền hoặc máy đang khóa thì tùy quyền người dùng đã bật, xem mục dưới.
- **Quyền để màn gọi hiện đủ màn hình (Android):** lần đầu vào app sau khi cài, `NhacQuyenCuocGoi` liệt kê các quyền còn thiếu (`shared/quyen/quyen-cuoc-goi.ts`, mở lại ở Cài đặt thông báo). Máy đang khóa: full-screen intent mở `IncomingCallActivity` (Android 14 trở lên cần Thông báo toàn màn hình; OPPO, realme còn cần Hiển thị trên màn hình khóa). Máy đang mở ở app khác: Android chỉ cho thẻ nổi, trừ khi đã bật Hiển thị trên ứng dụng khác (`SYSTEM_ALERT_WINDOW`) thì bản vá thư viện mở thẳng `IncomingCallActivity`. Công tắc riêng của hãng app không đọc được, chỉ mở đúng trang. Hai quyền của Android đọc qua module native `apps/mobile/modules/quyen-cuoc-goi`.
- **Bản vá thư viện:** `patches/expo-callkit-telecom.patch` (pnpm tự áp khi cài) thêm tên người gọi vào dòng nội dung của thông báo cuộc gọi đến, vì ColorOS ép tên ở dòng đầu còn vài pixel; và mở màn gọi đến khi đang dùng app khác nếu có quyền Hiển thị trên ứng dụng khác. Nâng phiên bản thư viện thì thử lại trên máy OPPO, realme rồi mới bỏ hoặc làm lại bản vá.
- **Giới hạn đã biết:** bấm Từ chối trên thông báo khi app đã tắt thì chỉ tắt chuông ở máy đó. JS không chạy nên server không biết, bên gọi đổ chuông tới hết hạn và người từ chối nhận thêm thông báo gọi nhỡ.
- **Gửi lại chuông:** request gọi chỉ chờ FCM `ChoPhatChuongToiDaGiay` giây. Tin gặp lỗi tạm hoặc quá giờ chờ được `GuiLaiChuongWorker` gửi lại ở nền tới khi được, hết hạn đổ chuông, hoặc cuộc gọi đã tắt chuông. Hàng đợi nằm trong bộ nhớ từng tiến trình API.
- Khi phiên hệ thống biến mất mà không ai bấm gì, và mỗi lần app quay lại foreground hoặc nối lại realtime, app hỏi lại `GET cuoc-goi/{id}` (sự kiện chỉ là cái chuông, có thể rớt).
- **Phòng:** Opus (tiếng nói, DTX và RED bật), video bật simulcast (540p kèm 360p, 180p), adaptive stream, dynacast, mặc định 540p, camera trước. Mất kết nối ngoài ý muốn mà thư viện không nối lại được thì app kết thúc cuộc gọi (`ket_qua = loi`); nối lại trong thời gian ngắn do LiveKit lo, server chờ `MatKetNoiToiDaGiay`.

### Chạy thử

Cần dev client: `pnpm --filter @gymbase/mobile exec expo prebuild --platform android` rồi `pnpm mobile:android` (xem [chay-mobile.md](../onboarding/chay-mobile.md), mục "Gọi thoại, video"). Backend cấu hình `LiveKit:Url` (địa chỉ máy thật tới được, ví dụ `ws://<IP-LAN>:7880`), `ApiKey`, `ApiSecret` và `ThongBao:PushProvider = FCM` (chuông khi tắt app cần FCM thật). Hai máy đăng nhập hai tài khoản đã là bạn bè.

### Còn lại (`TODO(CALL)` trong code)

- Máy thật: chuông và màn gọi đến khi tắt app trên Android 14+ (quyền full-screen intent) và trên Xiaomi, Oppo; thoại, video, âm thanh (tai nghe, loa ngoài) với Core-Telecom; đổi Wi-Fi sang 4G giữa cuộc; mục 1.7 đủ tình huống.
- iOS: CallKit cần Apple Developer, VoIP push (PushKit) từ backend (`FcmPushSender` chưa gửi), kiểm quyền micro, camera trước khi vào phòng.
- Gọi lại từ dòng cuộc gọi nhỡ; thông báo lỗi riêng cho từng mã (đã chặn, rate limit 429) thay cho thông báo chung "Không gọi được".
- Gọi nhóm trên app: đã viết ở #80, xem mục 2.18.

## 2.18. App gọi nhóm (#80)

**Trạng thái:** đã viết và test phần logic và khung chat (Jest, bản giả của API, hệ điều hành và LiveKit); lưới nhiều người chưa chạy trên máy thật nên chưa đạt "nhiều máy cùng phòng thật", "chuông nhóm khi tắt app" và "đổi mạng". Dùng lại thư viện và bộ điều khiển của mục 2.17, không đổi thư viện.

- **Khung chat nhóm:** nút gọi thoại, gọi video ở đầu màn (cùng điều kiện như 1-1: nhóm không `chi_doc`). Nhóm đã có cuộc gọi thì `POST cuoc-goi` đưa người bấm vào luôn cuộc đó. Khi nhóm còn cuộc gọi diễn ra (`GET cuoc-goi/dang-dien-ra`, làm mới theo `CuocGoiDen`, `CuocGoiThayDoi` và mỗi lần nối lại realtime) và mình chưa ở cuộc gọi nào, đầu khung chat hiện dòng "Nhóm đang gọi thoại/video" kèm nút **Tham gia**. Dòng cuộc gọi (loại `cuoc_goi`) trong khung chat nhóm dùng lại `DongCuocGoi` của 1-1.
- **Bộ điều khiển:** `thamGia` (hỏi quyền, `POST nghe` kèm `ma_thiet_bi`, đăng ký với hệ thống như cuộc gọi đi, vào phòng); trạng thái có thêm `cuocTroChuyenId` để màn gọi biết hội thoại (tên nhóm, thành viên lấy từ cache của màn chat). `409 CALL_FULL` (đủ người) thì không vào phòng, báo "Cuộc gọi đã đủ người". Bị loại khỏi nhóm hoặc bị chặn: server đuổi khỏi phòng, app thấy mất kết nối bất thường, hỏi `GET cuoc-goi/{id}`; `403`, `404` hoặc cuộc đã kết thúc thì đóng màn êm ("Cuộc gọi đã kết thúc"), lỗi mạng thì vẫn báo lỗi như 1-1.
- **Màn gọi nhóm** (`components/luoi-nguoi-goi.tsx`): một ô lớn (người đang nói hoặc người được chạm chọn) kèm hàng ô nhỏ cho những người còn lại, mình ở cuối; mỗi ô hiện camera hoặc chữ cái đầu, tên, biểu tượng tắt mic, viền cho người đang nói; hiện số người trong phòng. Gọi thoại cũng dùng lưới này như danh sách người. Tên người lấy từ `thanh-vien` theo `identity` LiveKit (là id tài khoản). Nút mic, camera, kết thúc dùng lại của 1-1 ("Kết thúc" ở nhóm là rời cuộc gọi). Logic chia lưới là hàm thuần `chiaLuoi` (có test).
- **Chuông nhóm:** server quyết định ai được đổ chuông (trừ người tắt chuông và người đang ở cuộc gọi khác, mục 2.10); app chỉ hiện chuông cho `CuocGoiDen` và FCM nhận được, người không được đổ chuông thấy nút Tham gia. Chuông nhóm dùng lại đường gọi đến của 1-1; tên hiện trên màn gọi đến hệ thống là tên người gọi.
- **Còn lại** (`TODO(CALL)` trong code): thử nhiều máy cùng phòng thật (lưới, tải máy, băng thông khi nhiều ô cùng bật hình), chuông nhóm khi tắt app và đổi mạng (cùng với mục 2.17); thông báo thường "nhóm đang gọi" cho người tắt chuông chưa có (backend, mục 2.10).

---

# 3. Còn chờ xác nhận

| Câu hỏi | Đề xuất |
| --- | --- |
| Tin nhắn chờ từ người lạ có hiện nội dung trên thông báo không? | Không |
| Gọi thoại nhóm tối đa mấy người? | 20 |
| Lộ trình nhóm đông hơn 49 học viên thì sao? | Không cho tạo quá 49 (đã làm theo đề xuất, chưa được xác nhận) |
| Thu hồi tin có giới hạn thời gian không? | Không |
| Đang gọi dở mà nhóm khác gọi thì có đổ chuông không? | Không, chỉ hiện thông báo |
| Lưu lịch sử tin nhắn, cuộc gọi bao lâu? | Lưu mãi |
| Nhóm đã chỉ-đọc thì có gọi được không? | Không |
| Hai người bấm gọi nhau cùng lúc? | Thành một cuộc gọi |
| Đang gọi thì bị chặn hoặc bị đưa ra khỏi nhóm? | Bị ngắt khỏi cuộc gọi |
| Gọi nhóm mà không ai vào? | Chuông dừng sau 30 giây, cuộc gọi tự kết thúc |

---

*Lý do các lựa chọn kỹ thuật, dành cho người lập trình:*
[ADR-4](../adr/0004-realtime-signalr-dong-bo-theo-so-thu-tu.md) (nhắn tin tức thì),
[ADR-5](../adr/0005-goi-thoai-video-livekit-tu-van-hanh.md) (cuộc gọi),
[ADR-6](../adr/0006-push-tin-nhan-hien-noi-dung.md) (thông báo tin nhắn).
