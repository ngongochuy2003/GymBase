# Lộ trình: luồng màn hình (học viên và PT)

> **Ngày viết:** 21/11/2026 · **Cập nhật:** 28/12/2026 · **Trạng thái:** PoC (PT-01, PT-02, PT-03 gồm đóng lộ trình và hoạt động gần đây, HV-01, HV-01a, HV-02 phần tiến độ, HV-04, HV-05, HV-06, HV-07a, HV-07b, HV-07c, HV-08a, HV-08b, PT-04, PT-05, PT-06 dùng API; chưa làm HV-02 đủ bốn tab, HV-03) · **Đối chiếu code:** a3450bb (+ thay đổi chưa commit)

Nguồn: `Tài liệu dự án/GymBase_V1_Workflow_Thiet_Ke.docx`, phần 05 đến 14, đã áp các quyết định trong [adr.md](adr.md), và các màn
app đã tự dựng khi thiết kế gốc chưa vẽ. Phần chữ của docx rất ngắn, nội dung nằm trong ảnh storyboard nên tài liệu này đọc từ ảnh.
Chỉ mô tả **đi từ đâu tới đâu**. Quy tắc nghiệp vụ (vòng đời lộ trình, ai được làm gì, hạn check-in, giới hạn) viết ở tài liệu riêng
và chỉ được trỏ tới từ đây. Mã `Nx` là quyết định nghiệp vụ trong `adr.md`. Bảng và cột dữ liệu: [12-thay-doi-schema.md](../../../database/diagrams/12-thay-doi-schema.md) phần B.

Mỗi màn có dòng **Trên app** ghi file màn trong `apps/mobile/src/features/lo-trinh/screens/` và chỗ app còn khác thiết kế.

## 1. Thuật ngữ và quy ước

| Từ | Nghĩa trong tài liệu này |
| --- | --- |
| Học viên, PT | Hai nhóm người dùng, theo [GLOSSARY.md](../../../GLOSSARY.md). Một tài khoản có thể là cả hai nên cùng một người thấy cả hai sub-tab của tab Lộ trình. |
| Lộ trình | Chương trình tập và ăn có mục tiêu, ngày bắt đầu, số tuần, lịch bữa ăn và buổi tập, chu kỳ cân nặng và ảnh cơ thể, ghi chú. PT đã xác minh lập cho bạn bè: **đơn** (một học viên) hoặc **nhóm** (nhiều học viên chung một lộ trình), loại suy ra từ số người chọn (N62). Ai cũng lập được **lộ trình tự tạo** cho chính mình, không có PT (N60, N64). Check-in và tiến độ luôn tính riêng từng người. Thuật ngữ: [GLOSSARY.md](../../../GLOSSARY.md). |
| Thành viên | Học viên được mời vào một lộ trình. Phải chấp nhận lời mời mới tham gia (N23). Trạng thái ở mục 5. |
| Nhiệm vụ | Một mốc trong ngày của lộ trình: bữa ăn, buổi tập, cân nặng, ảnh cơ thể. |
| Check-in | Học viên báo cáo **bữa ăn hoặc buổi tập** (trạng thái, ảnh, ghi chú) để PT duyệt. Cân nặng và ảnh cơ thể chỉ được **ghi nhận**, không qua duyệt (N16). |
| Mã màn hình | `HV-xx` cho học viên, `PT-xx` cho PT. |

Điều hướng chung:

- Tab Lộ trình có hai sub-tab: **Lộ trình của tôi** và **Lộ trình tôi quản lý** (N8). Không có tab "Lộ trình mẫu" ở V1.
- Đầu màn Lộ trình chỉ có tiêu đề và hai sub-tab. Hàng chip "Dành cho bạn, Xu hướng, Lộ trình, ..." chỉ ở Trang chủ (N9).
- Thanh dưới 5 mục (Trang chủ, **Lộ trình**, nút `+`, Tin nhắn, Cá nhân) chỉ hiện ở màn tab gốc (HV-01, PT-01); **ẩn ở mọi màn con**, màn con có nút quay lại (N10).
- Nút `+` giữ nguyên là soạn bài (N11), không có hành động nào của Lộ trình.
- Thanh đầu của màn tab gốc: logo, tìm kiếm, chuông thông báo, ảnh đại diện.

## 2. Bản đồ tổng

```mermaid
flowchart TD
    TAB[Tab Lộ trình] --> HV01[HV-01 Lộ trình của tôi]
    TAB --> PT01[PT-01 Lộ trình tôi quản lý]

    HV01 --> HV01a[HV-01a Chi tiết lời mời]
    HV01 --> HV02[HV-02 Chi tiết lộ trình]
    HV01 --> HV04[HV-04 Check-in bữa ăn]
    HV01 --> HV06[HV-06 Check-in buổi tập]
    HV01 --> HV08a[HV-08a Ghi cân nặng]
    HV01 --> HV08b[HV-08b Ghi ảnh cơ thể]
    HV01 --> HV05[HV-05 Chi tiết check-in đã gửi]
    HV01 -.-> HV03[HV-03 Nhiệm vụ hôm nay<br/>chưa làm]
    HV02 --> HV07a[HV-07a Theo dõi cân nặng]
    HV02 --> HV07b[HV-07b Ảnh cơ thể theo mốc]
    HV02 --> HV07c[HV-07c Lịch sử check-in]
    HV07c --> HV05
    HV04 --> HV05
    HV06 --> HV05
    HV05 -- "chỉnh sửa" --> HV04
    HV05 -- "chỉnh sửa" --> HV06

    PT01 --> PT02[PT-02 Tạo lộ trình]
    PT01 --> PT03[PT-03 Chi tiết lộ trình học viên]
    PT01 --> PT05[PT-05 Duyệt nhanh]
    PT02 --> PT02a[PT-02a Chi tiết bữa ăn]
    PT02 --> PT02b[PT-02b Chi tiết buổi tập]
    PT02 --> PT03
    PT03 --> PT04[PT-04 Đánh giá check-in]
    PT03 --> PT05
    PT05 --> PT04
    PT03 --> PT06[PT-06 Chỉnh sửa kế hoạch]
    PT06 --> PT02a
    PT06 --> PT02b

    PT02 -. gửi lời mời .-> HV01a
    HV01a -. tham gia, từ chối .-> PT03
    HV04 -. gửi check-in .-> PT04
    PT04 -. duyệt, yêu cầu bổ sung .-> HV05
    HV08a -. ghi nhận, PT xem trong tiến độ .-> PT03
    PT03 -. đóng lộ trình .-> HV01
```

Nét liền là điều hướng trong app. Nét chấm từ một màn tới màn "chưa làm" là lối vào đã có trong thiết kế nhưng app chưa có màn;
nét chấm giữa hai vai trò là tác động chéo (kèm thông báo, xem mục 6).

### Danh sách màn và tình trạng trên app

"Theo thiết kế" là có ảnh trong docx; "tự dựng" là thiết kế gốc chưa vẽ, app dựng theo đề xuất ghi ở `adr.md`, chờ thiết kế chính thức.

| Mã | Màn | File màn | Tình trạng |
| --- | --- | --- | --- |
| HV-01 | Lộ trình của tôi | `lo-trinh-screen.tsx` (sub-tab đầu) | Theo thiết kế phần 06; thẻ lời mời và nhóm "Đã kết thúc" tự dựng |
| HV-01a | Chi tiết lời mời | `loi-moi-lo-trinh-screen.tsx` | Tự dựng |
| HV-02 | Chi tiết lộ trình | `chi-tiet-lo-trinh-screen.tsx` | Thẻ lộ trình và ba tab Hôm nay, Tiến độ (giống HV-07 tab Tổng quan), Kế hoạch; lối tắt và tab Ảnh chưa làm |
| HV-03 | Nhiệm vụ hôm nay (dòng thời gian) | Không có | Chưa làm; khối "Nhiệm vụ hôm nay" ở HV-01 dùng tạm |
| HV-04 | Check-in bữa ăn | `check-in-bua-an-screen.tsx` | Theo thiết kế phần 08, 09 |
| HV-05 | Chi tiết check-in đã gửi | `chi-tiet-check-in-bua-an-screen.tsx`, `chi-tiet-check-in-buoi-tap-screen.tsx` | Bữa ăn theo thiết kế phần 06; buổi tập và trạng thái cần bổ sung tự dựng |
| HV-06 | Check-in buổi tập | `check-in-buoi-tap-screen.tsx` | Theo thiết kế phần 10 |
| HV-07 | Tiến độ (bốn tab) | Không có màn bốn tab | Tab Tổng quan nằm ở HV-02; ba tab còn lại là HV-07a, HV-07b, HV-07c |
| HV-07a | Theo dõi cân nặng | `chi-tiet-can-nang-screen.tsx` | Tự dựng; đọc từ API |
| HV-07b | Ảnh cơ thể theo mốc | `anh-theo-moc-screen.tsx` | Tự dựng; đọc từ API |
| HV-07c | Lịch sử check-in | `lich-su-check-in-screen.tsx` | Tự dựng; đọc từ API |
| HV-08a | Ghi cân nặng | `ghi-can-nang-screen.tsx` | Tự dựng; đọc và lưu qua API |
| HV-08b | Ghi ảnh cơ thể | `ghi-anh-co-the-screen.tsx` | Tự dựng; đọc và lưu qua API |
| HV-09 | Lộ trình tự tạo | Dùng PT-02, PT-03, HV-01 | Tạo được qua PT-02 và hiện ở PT-01, PT-03, HV-01; xem mục HV-09 |
| PT-01 | Lộ trình tôi quản lý | `lo-trinh-screen.tsx` (sub-tab sau) | Theo thiết kế phần 12; bộ lọc, thẻ lộ trình nhóm, nhãn "Tự tạo", nút "Xem thêm" tự dựng; đọc từ API; thẻ có nhiệm vụ tiếp theo và cảnh báo quá hạn |
| PT-02 | Tạo lộ trình | `tao-lo-trinh-screen.tsx` | Theo thiết kế phần 13; khối "Kế hoạch tập luyện" và bộ chọn ngày tự dựng; tạo qua API; lưu nháp và "Bắt đầu lại" (nút tự dựng) |
| PT-02a | Chi tiết bữa ăn | `dat-bua-an-screen.tsx` | Tự dựng |
| PT-02b | Chi tiết buổi tập | `dat-buoi-tap-screen.tsx` | Tự dựng |
| PT-03 | Chi tiết lộ trình học viên | `chi-tiet-lo-trinh-hoc-vien-screen.tsx` | Đầu màn và tab Hôm nay theo thiết kế phần 14; ba tab còn lại, danh sách thành viên, đóng lộ trình tự dựng; mọi phần đọc từ API |
| PT-04 | Đánh giá check-in | `danh-gia-check-in-screen.tsx` | Bữa ăn theo thiết kế phần 14; buổi tập và trạng thái xem lại tự dựng; đọc và đánh giá qua API |
| PT-05 | Duyệt nhanh check-in | `duyet-nhanh-screen.tsx` | Tự dựng; đọc và đánh giá qua API |
| PT-06 | Chỉnh sửa kế hoạch | `sua-ke-hoach-screen.tsx` | Tự dựng theo PT-02, chờ thiết kế; đọc và lưu qua API |

Các màn ở bảng trên dùng API lộ trình. Dữ liệu mẫu (`features/lo-trinh/data/seed.ts`) chỉ còn cho test.

## 3. Luồng học viên

### HV-01 Lộ trình của tôi (danh sách)

Điểm vào: tab Lộ trình, sub-tab "Lộ trình của tôi" (mặc định); thông báo về lời mời, lộ trình hoặc đánh giá của PT.

Bản thiết kế dùng là **danh sách nhóm theo trạng thái** (phần 06, N7). Bốn lối tắt của bản tổng quan (phần 05) không dùng ở đây,
chuyển vào HV-02. Học viên có thể có nhiều lộ trình từ nhiều PT. Từ trên xuống:

| Khối | Nội dung |
| --- | --- |
| Lời mời tham gia (N23) | Mỗi lời mời đang chờ là một thẻ: ảnh, tên lộ trình, tên PT, thời gian, nút "Xem chi tiết". Nằm trên các lộ trình đang thực hiện |
| Lộ trình đang thực hiện | Thẻ gọn: ảnh bìa (API trả `anh_bia_url`, chưa có ảnh thì hiện chữ cái đầu của tên), tên, PT, ngày bắt đầu đến ngày kết thúc (số tuần), "Tuần x / y", thanh và "Thời gian đã qua: n%" (tính theo ngày, không phải kết quả tập) |
| Nhiệm vụ hôm nay | Của lộ trình đang thực hiện đầu tiên, **chỉ bữa ăn và buổi tập**: ngày, "x/y hoàn thành" (chỉ đếm hai loại này); mỗi dòng có biểu tượng, tên, mô tả, nút "Check-in ngay" khi đến giờ (có vòng sáng nở ra rồi mờ, lặp chậm để gây chú ý; tắt khi bật giảm chuyển động), dấu tick khi đã xong, dấu chéo khi không hoàn thành |
| Theo dõi định kỳ | Cân nặng và ảnh cơ thể của hôm nay, tách khỏi "Nhiệm vụ hôm nay" vì lặp theo tuần chứ không phải việc ăn tập hằng ngày. Khối riêng ngay dưới, không tính vào "x/y hoàn thành"; mỗi dòng có nút "Ghi ngay" khi đến giờ, dấu tick khi đã ghi |
| Đã kết thúc (n) | Thẻ gọn như trên, thay "Tuần x / y" bằng nhãn Hoàn thành hoặc Thất bại, kèm dòng "Lý do đóng: …" (chữ mới, chờ thiết kế). API trả lý do cho mọi thành viên của lộ trình; thông báo đóng thì không chứa lý do |

| Thao tác | Đích |
| --- | --- |
| "Xem chi tiết" trên thẻ lời mời | HV-01a |
| Bấm thẻ lộ trình | HV-02 |
| Nhiệm vụ bữa ăn hoặc buổi tập trong khung check-in | HV-04 hoặc HV-06. Qua khung mà chưa gửi thì thành bỏ lỡ, không mở form nữa |
| Nhiệm vụ bữa ăn hoặc buổi tập đã gửi | HV-05 |
| Nhiệm vụ cân nặng hoặc ảnh cơ thể (chưa ghi hay đã ghi) | HV-08a hoặc HV-08b; đã ghi thì điền sẵn để sửa |
| Nhiệm vụ chưa tới khung check-in, hoặc đã qua khung mà chưa gửi (bữa ăn, buổi tập) | Mở HV-04 hoặc HV-06 ở chế độ chỉ xem: có thông báo đầu form, không có nút gửi. Khung mở từ 15 phút trước giờ dự kiến đến giờ của bữa ăn hoặc buổi tập kế tiếp, nhiệm vụ cuối ngày đến 23:59; cân nặng và ảnh mở cả ngày (N69) |
| Bấm tiêu đề khối "Nhiệm vụ hôm nay" | HV-03 (chưa làm; trên app không bấm được) |
| Menu `...` trên thẻ | Chưa có thiết kế; trên app thẻ chưa có nút này |
| Chuyển sub-tab "Lộ trình tôi quản lý" | PT-01 |

Trạng thái trống: khối có icon trong vòng nền nhạt, tiêu đề, mô tả và nút "Tự tạo lộ trình" (HV-09). Chưa có lộ trình nào (kể cả lời mời và đã kết thúc): "Bắt đầu hành trình của bạn", nói PT sẽ mời và lộ trình hiện ở đây khi chấp nhận. Chỉ còn lời mời hoặc lộ trình đã kết thúc: "Bạn chưa có lộ trình đang chạy", nút đổi thành "Tự tạo lộ trình mới" nếu đã có lộ trình kết thúc. Chưa có:
gộp nhiệm vụ hôm nay của nhiều lộ trình (khối chỉ lấy lộ trình đầu tiên); lối vào HV-09. Mỗi khối ("Nhiệm vụ hôm nay", "Theo dõi định kỳ") ẩn khi hôm nay không có dòng nào của loại đó, và tải lại mỗi phút để khung đóng mở kịp; dòng bỏ lỡ là dấu chéo, không bấm được.

### HV-01a Chi tiết lời mời (N23, chưa có thiết kế chính thức)

Điểm vào: thẻ lời mời ở HV-01. Trên app: `loi-moi-lo-trinh-screen.tsx`. Màn con, không có thanh dưới (N10). Từ trên xuống: thông tin lộ trình (ảnh bìa, tên, PT, thời gian, loại đơn hay nhóm), lời nhắn từ PT, mục tiêu, kế hoạch dinh dưỡng, lịch tập (hàng chip chọn tuần như PT-02, mặc định Tuần 1, tuần sửa riêng có chấm), theo dõi định kỳ. Cuối nội dung là hai nút **Từ chối** và **Tham gia**: **không ghim** ở đáy màn, phải cuộn hết mới thấy.

| Thao tác | Đích |
| --- | --- |
| "Tham gia", rồi xác nhận | Về HV-01; thẻ lời mời mất, lộ trình vào nhóm đang thực hiện |
| "Từ chối", rồi xác nhận | Về HV-01; thẻ lời mời mất |
| "Hủy" ở hộp xác nhận | Ở lại HV-01a, chưa trả lời |

Học viên nhận thông báo `loi_moi_lo_trinh`; PT được báo khi có người trả lời. Lộ trình đã đóng hoặc đã trả lời thì không còn hai nút. Chưa làm: bấm thông báo mời mở đúng màn này (hiện mở tab Lộ trình), lý do từ chối.

### HV-02 Chi tiết lộ trình

Điểm vào: thẻ lộ trình ở HV-01.

**Thiết kế (phần 06):** ảnh bìa, tên, tuần x/12, thời gian, % hoàn thành; ba số cân nặng (hiện tại, mục tiêu, còn lại). Bốn lối tắt
(chuyển từ bản tổng quan của HV-01): Kế hoạch ăn, Lịch tập, Tiến độ, Ảnh cơ thể. Bốn tab:

| Tab | Nội dung | Thao tác |
| --- | --- | --- |
| Hôm nay | Danh sách nhiệm vụ hôm nay, mỗi dòng có ảnh nhỏ, tên, giờ, kcal | Dòng bữa ăn sang HV-04, buổi tập sang HV-06, cân nặng sang HV-08a, ảnh sang HV-08b |
| Kế hoạch | Kế hoạch ăn và lịch tập của lộ trình | Chưa có thiết kế. Lối tắt "Kế hoạch ăn" và "Lịch tập" mở tab này. Có thể dùng lại tab Kế hoạch của PT-03 (chỉ xem, đã dùng ở HV-01a) |
| Tiến độ | Rút gọn của HV-07 | Chưa có thiết kế |
| Ảnh | Ảnh cơ thể theo mốc | Chưa có thiết kế; có thể dùng HV-07b |

Nút `...` ở góc phải mở menu (chưa có thiết kế).

**Trên app:** đầu màn là thẻ lộ trình như ở HV-01 nhưng không bấm, không mũi tên (ảnh bìa phủ đầu thẻ, tên nằm trên ảnh với lớp tối ở đáy; bên dưới PT, thời gian, Tuần x/y, "Thời gian đã qua: n%", thanh tiến độ), dưới là ba tab, mỗi tab một câu hỏi:

| Tab | Trả lời | Nội dung |
| --- | --- | --- |
| Hôm nay (mặc định khi lộ trình đang thực hiện; ẩn khi đã đóng) | Hôm nay làm gì | Khối "Nhiệm vụ hôm nay" và "Theo dõi định kỳ" như HV-01, có nút "Check-in ngay"; không có nhiệm vụ thì ghi "Hôm nay chưa có nhiệm vụ."; đang tải hoặc tải lỗi thì nói rõ, lỗi có "Thử lại" |
| Tiến độ | Tiến triển ra sao | Theo ảnh phần 11 (HV-07 tab Tổng quan), các khối trồi lên lần lượt; khối mục tiêu không nhắc lại tên lộ trình vì thẻ đầu đã có |
| Kế hoạch | PT giao những gì | Lời nhắn từ PT, mô tả lộ trình (nếu có), kế hoạch dinh dưỡng và lịch tập (mỗi bữa, buổi là một dòng gọn, bấm để xem món hoặc bài tập; mở vào tuần hiện tại, chọn xem từng tuần), theo dõi định kỳ |

Chưa tải được thông tin chung thì ẩn thẻ đầu và các tab, chỉ còn phần tiến độ. Các khối của tab Tiến độ:

| Khối | Thao tác |
| --- | --- |
| Tiến độ mục tiêu: nhãn "Mục tiêu" và tên mục tiêu tập luyện, % đã đi (số lớn bên phải), ba ô Hiện tại, Mục tiêu, Còn lại (kg), thanh tiến độ kèm kg lúc bắt đầu và kg mục tiêu ở hai đầu, rồi "Đã tăng" hoặc "Đã giảm" theo chiều thay đổi thật, số ngày còn lại tính theo hôm nay ở Việt Nam. Thành viên chưa có cân nặng đầu và đích thì chỉ ghi tên mục tiêu tập luyện và số ngày còn lại | Không |
| Biểu đồ cân nặng các tuần đã đo | "Chi tiết" mở HV-07a |
| Ba chỉ số: buổi tập hoàn thành, bữa ăn đã check (cả hai đếm số đã check-in trên số đến hạn), tuân thủ kế hoạch ("—" khi chưa có nhiệm vụ đến hạn) | Hai ô đầu mở HV-07c lọc sẵn theo loại (N42); ô "Tuân thủ kế hoạch" chưa có màn |
| Ảnh cơ thể theo mốc: mốc đầu và mốc mới nhất | "Xem tất cả" mở HV-07b |
| Đánh giá từ PT: nhận xét mới nhất trên một check-in (N19) | Không |

Khối nào chưa có dữ liệu thì ẩn; chưa có gì cả thì thay bằng dòng "Chưa có số liệu tiến độ". Nhiệm vụ "đến hạn" là bữa ăn, buổi tập đã đóng khung hoặc đã có check-in. Chưa làm: ba số cân nặng, bốn lối tắt, tab Ảnh (ảnh theo mốc đã có trong tab Tiến độ), menu `...`.

### HV-03 Nhiệm vụ hôm nay (dòng thời gian, chưa làm)

**Trên app:** chưa có màn này; khối "Nhiệm vụ hôm nay" ở HV-01 thay tạm.

Điểm vào theo thiết kế (phần 07): tiêu đề khối Nhiệm vụ ở HV-01, tab Hôm nay của HV-02, thông báo nhắc nhiệm vụ. Bỏ hàng chip ở đầu
màn (N9). Nội dung:

- Vòng tiến độ "2/4 nhiệm vụ hôm nay" và tên lộ trình.
- Dòng thời gian dọc theo giờ: bữa sáng, bữa trưa, buổi tập, cân nặng và ảnh cơ thể (hai mục sau chỉ xuất hiện đúng ngày theo chu kỳ của lộ trình, N4, N17).
- Khối "Nhắc nhở từ PT" (tên, nội dung lời nhắn, menu `...`).
- Nút cố định "Check-in nhanh".

| Thao tác | Đích |
| --- | --- |
| Bấm nhiệm vụ bữa ăn chưa check-in (nhãn "Đến giờ check-in" hoặc "Check-in ngay") | HV-04 |
| Bấm nhiệm vụ bữa ăn hoặc buổi tập đã gửi | HV-05 |
| Bấm buổi tập chưa check-in | HV-06 |
| Bấm cân nặng hoặc ảnh cơ thể | HV-08a hoặc HV-08b; sau khi ghi thì nhãn "Đã ghi" |
| Nút "Check-in nhanh" | Chưa rõ: mở nhiệm vụ đến giờ gần nhất, hay một bảng chọn nhiệm vụ |

"Nhắc nhở từ PT" chưa có nguồn dữ liệu: chưa rõ là lời nhắn riêng PT viết hay nhận xét mới nhất. Nhãn trạng thái mỗi nhiệm vụ xem mục 5.

### HV-04 Check-in bữa ăn

Điểm vào: nhiệm vụ bữa ăn đến giờ (HV-01, sau này HV-03 và HV-02), hoặc "Chỉnh sửa check-in" ở HV-05. **Trên app:** `check-in-bua-an-screen.tsx`, gửi và sửa
qua API; ảnh tải lên trước rồi mới gửi. Lỗi của server (đã gửi rồi, ngoài khung, đã duyệt) hiện ngay trên nút, form giữ nguyên.
Lộ trình tự tạo ẩn khối "PT sẽ xem và phản hồi", ô ghi chú là "Ghi chú", nút là "Lưu check-in" (khi sửa: "Lưu thay đổi"); HV-06 cũng vậy, riêng nút gửi lần đầu vẫn là "Hoàn thành buổi tập".
Trình tự trên một màn cuộn:

1. Đầu màn: "Check-in" kèm tên bữa, dòng phụ là tên lộ trình.
2. Kế hoạch bữa: ảnh món, tên bữa, giờ, mô tả món, năng lượng dạng "~ 550 kcal". Không có P, C, F (N37).
3. Trạng thái bữa ăn (bắt buộc): **Đã ăn** hoặc **Bỏ bữa** (N3). Không có "Ăn một phần"; ăn thiếu hoặc khác kế hoạch thì ghi trong ghi chú.
4. Ảnh bữa ăn: tối đa 3, nút "Chụp ảnh" và "Chọn từ thư viện", ảnh đã thêm có nút xóa.
5. Ghi chú gửi PT (không bắt buộc), tối đa **300 ký tự** (N6), có bộ đếm.
6. Nút "Gửi PT đánh giá" và khối giải thích "PT sẽ xem và phản hồi".

Khi mở từ "Chỉnh sửa check-in": form điền sẵn dữ liệu đã gửi, tiêu đề "Sửa check-in", nút "Gửi lại cho PT".

| Thao tác | Đích |
| --- | --- |
| Gửi | Quay về màn trước: nhiệm vụ chuyển "Đã gửi", hiện toast "Đã gửi check-in bữa trưa. PT sẽ xem sớm." |
| Chụp ảnh, chọn thư viện | Camera hoặc thư viện, rồi quay lại HV-04 |
| Quay lại khi đã nhập dở | Hộp hỏi "Bỏ thay đổi?" với "Tiếp tục nhập" và "Bỏ thay đổi"; chưa đổi gì thì thoát luôn, gửi xong thì thoát không hỏi. Áp dụng cho nút quay lại trên màn và nút Back của Android; cử chỉ vuốt quay lại của iOS chưa chặn. Nội dung hộp hỏi tự dựng, chờ thiết kế |

### HV-05 Chi tiết check-in đã gửi

Điểm vào: nhiệm vụ đã gửi ở HV-01, một dòng ở HV-07c, thông báo "PT đã đánh giá". **Trên app:** hai màn,
`chi-tiet-check-in-bua-an-screen.tsx` (route `/chi-tiet-check-in`) và `chi-tiet-check-in-buoi-tap-screen.tsx`. Từ trên xuống:

- Ô kết quả lớn: Đã ăn hoặc Bỏ bữa; Đã tập, Tập một phần hoặc Nghỉ tập (xanh, cam, đỏ theo kết quả). Chưa duyệt thì thêm dòng "Đang chờ PT duyệt" hoặc "PT yêu cầu bổ sung".
- Thẻ kế hoạch bữa hoặc buổi tập (buổi tập có danh sách bài, bài nào đã tick, "Xem hướng dẫn" ở bài có link).
- Ảnh đã gửi (hoặc "Bạn không gửi ảnh nào"), ghi chú của học viên (hoặc "Bạn không ghi chú gì").
- Khối "Đánh giá từ PT" khi đã duyệt, hoặc "Yêu cầu bổ sung từ PT" khi PT yêu cầu bổ sung: tên PT, giờ, nội dung. PT duyệt mà không nhập nhận xét (tùy chọn) thì thay nội dung bằng dòng chữ nghiêng, mờ "(PT không để lại nhận xét)", không vẽ bong bóng rỗng.
- Nút "Chỉnh sửa check-in" và "Nhắn PT".

Ba trạng thái (N13; PT mở lại bản đã duyệt đang tạm hoãn, nên câu "nhắn PT để mở lại" chưa làm được):

| Trạng thái | Nội dung màn | "Chỉnh sửa check-in" |
| --- | --- | --- |
| Chờ PT duyệt | Chưa có khối đánh giá | Hiện |
| PT yêu cầu bổ sung | Khối "Yêu cầu bổ sung từ PT" nêu cần bổ sung gì | Hiện; sửa xong gửi lại, về "Chờ PT duyệt" |
| Đã duyệt | Khối "Đánh giá từ PT" | **Ẩn**, thay bằng dòng "PT đã duyệt check-in này. Muốn đổi, hãy nhắn PT để mở lại." |

| Thao tác | Đích |
| --- | --- |
| "Chỉnh sửa check-in" | HV-04 hoặc HV-06 với dữ liệu đã nhập |
| "Nhắn PT" | Cuộc trò chuyện 1-1 với PT của lộ trình |
| Quay lại | Màn trước đó |

Lộ trình tự tạo (HV-09) không có PT: check-in gửi là duyệt luôn (N49) và người tạo vẫn sửa được sau đó (N64), màn không có "Nhắn PT". Khung check-in chỉ chặn lần gửi đầu; sửa thì không theo khung (N69).

### HV-06 Check-in buổi tập

Điểm vào: nhiệm vụ buổi tập đến giờ (HV-01, sau này HV-03 và HV-02), hoặc "Chỉnh sửa check-in" ở HV-05. **Trên app:** `check-in-buoi-tap-screen.tsx`. Nội dung: thông tin buổi (tên, giờ, nhóm cơ, thời lượng), "Bài tập hôm nay" (ảnh minh họa, tên, số set x số lần, ô tick từng bài, "Xem hướng dẫn" ở bài có link), trạng thái buổi tập (Đã tập, Tập một phần, Nghỉ tập), ghi chú cho PT, một ảnh buổi tập (tùy chọn), nút "Hoàn thành buổi tập".

| Thao tác | Đích |
| --- | --- |
| "Hoàn thành buổi tập" | Quay về màn trước: buổi tập chuyển "Đã gửi", toast xác nhận (chưa có thiết kế, suy ra từ HV-04). Khi sửa thì tiêu đề "Sửa check-in buổi tập", nút "Gửi lại cho PT" |
| Tick bài tập | Đánh dấu tại chỗ, không đổi màn |
| "Xem hướng dẫn" ở bài có link (N41) | Mở link ngoài app; cũng có ở chi tiết check-in, lời mời, tab Kế hoạch |

Quy tắc sửa và duyệt như HV-05. Thiết kế chỉ vẽ trạng thái PT đã đánh giá cho bữa ăn; app dựng HV-05 buổi tập theo khuôn đó.

### HV-07 Tiến độ

Thiết kế (phần 11): một màn bốn tab trên cùng: Tổng quan, Cân nặng, Ảnh cơ thể, Check-in. Điểm vào: lối tắt "Tiến độ" hoặc "Ảnh cơ
thể" ở HV-02, tab Tiến độ của HV-02.

Tab Tổng quan gồm: tiến độ mục tiêu (từ x kg đến y kg, %, ngày còn lại), biểu đồ cân nặng 8 tuần, ba chỉ số (buổi tập hoàn thành,
bữa ăn đã check, tuân thủ kế hoạch), ảnh cơ thể theo mốc (nhãn "Tuần n" tính từ ngày bắt đầu lộ trình), "Đánh giá từ PT" (nhận xét
mới nhất của PT trên một check-in, kèm tên PT và thời điểm, N19).

**Trên app:** không có màn bốn tab. Tab Tổng quan đang là nội dung của HV-02; ba tab còn lại thành ba màn riêng có nút quay lại:
Cân nặng là HV-07a, Ảnh cơ thể là HV-07b, Check-in là HV-07c. Tab Check-in chỉ liệt kê bữa ăn và buổi tập; cân nặng và ảnh nằm ở
màn riêng của chúng.

| Thao tác | Đích |
| --- | --- |
| "Chi tiết" cạnh biểu đồ | HV-07a |
| "Xem tất cả" cạnh ảnh theo mốc | HV-07b |
| Bấm ô "Buổi tập hoàn thành" hoặc "Bữa ăn đã check" | HV-07c, lọc sẵn theo loại (N42) |
| Bấm ô "Tuân thủ kế hoạch" | HV-07c không lọc loại (ô tính cả bữa ăn và buổi tập); PT bấm thì sang tab Check-in, không lọc. Chờ thiết kế |
| Bấm một ảnh | Xem ảnh lớn, so sánh mốc (chưa có thiết kế) |

#### HV-07a Theo dõi cân nặng (tab Cân nặng, tự thiết kế)

Chưa có thiết kế gốc nên dựng theo khuôn các màn tiến độ. Trên app: `chi-tiet-can-nang-screen.tsx`, màn riêng có nút quay lại, mở từ "Chi tiết" cạnh biểu đồ ở HV-02. Từ trên xuống:

| Khối | Nội dung |
| --- | --- |
| Cân nặng hiện tại | Số lớn (lần cân mới nhất), mức đổi so với lúc bắt đầu (xanh nếu đi về phía mục tiêu, cam nếu đi ngược), rồi ba ô Bắt đầu, Mục tiêu, Còn lại (tính theo chiều mục tiêu, đã vượt đích thì về 0). Chưa đặt mục tiêu thì so với lần cân đầu, không tô màu và không có ba ô |
| Biểu đồ cân nặng | Cùng biểu đồ ở HV-07 tab Tổng quan: trục dọc co giãn theo dữ liệu, tối đa 8 điểm một màn, nhiều hơn thì cuộn ngang và mở sẵn ở đoạn mới nhất, bấm điểm để xem số kg |
| Thống kê | Cao nhất, Thấp nhất, mức đổi trung bình mỗi tuần |
| Lịch sử cân nặng | Từng lần cân, mới nhất ở trên: "Tuần n • Lần m", mức đổi so với lần trước (lần đầu ghi "Mốc đầu") và số kg |

Số lần cân mỗi tuần theo lộ trình. Màn mới ghi tuần và lần trong tuần, chưa hiện ngày của từng lần cân.

#### HV-07b Ảnh cơ thể theo mốc (tab Ảnh cơ thể, tự thiết kế)

Trên app: `anh-theo-moc-screen.tsx`, màn riêng mở từ "Xem tất cả" cạnh ảnh theo mốc ở HV-02. Mỗi mốc là một lần ghi ảnh cơ thể, nhãn tuần của lộ trình lúc ghi.

| Khối | Nội dung |
| --- | --- |
| So sánh mốc | Hai hàng chip chọn "Mốc trước" và "Mốc sau" (mặc định mốc đầu và mốc mới nhất). Hai ảnh cạnh nhau, nhãn "Tuần n" phía trên, cân nặng của tuần đó phía dưới, rồi dòng "Cách nhau n tuần • +x kg". Chọn cùng một mốc ở hai bên thì ghi "Cùng một mốc". Dưới 2 ảnh thì thay bằng lời nhắn cần ít nhất 2 ảnh mốc |
| Các mốc đã chụp | Danh sách mới nhất ở trên: ảnh nhỏ, "Tuần n", cân nặng tuần đó (hoặc "Chưa ghi cân nặng") và chế độ xem của ảnh ("Chỉ mình tôi" hoặc "Cho PT xem", N33), kèm "Đổi chế độ xem": bấm thì hiện hai lựa chọn, chọn là lưu ngay, đổi được cả khi lộ trình đã đóng (N74) |

Chưa có: xem ảnh lớn toàn màn hình; trạng thái chưa có ảnh nào mới chỉ là một dòng chữ.

#### HV-07c Lịch sử check-in (N42, tự thiết kế)

Trên app: `lich-su-check-in-screen.tsx`, màn riêng có nút quay lại, mở từ ô "Buổi tập hoàn thành" hoặc "Bữa ăn đã check" ở HV-02. Dữ liệu và bộ lọc lấy từ API, tải từng trang 20 dòng kèm nút "Xem thêm". Trên cùng là số đã check trên tổng và hai hàng chip lọc: loại (Tất cả, Bữa ăn, Buổi tập), kết quả
(Tất cả, Đã check, Bỏ lỡ). Dưới là danh sách nhóm theo ngày, mới nhất ở trên, mỗi nhóm ghi "Tuần n". Mỗi dòng: biểu tượng hoặc
ảnh nhỏ, mô tả món hoặc nhóm cơ, trạng thái duyệt. Dòng đã check-in ghi tên theo kế hoạch lúc gửi. Bấm dòng có check-in sang HV-05; dòng bỏ lỡ không bấm được. Chưa có màn cho ô "Tuân thủ
kế hoạch".

### HV-08a Ghi cân nặng (tự dựng)

Điểm vào: nhiệm vụ cân nặng ở HV-01 (sau này HV-03, HV-02). **Trên app:** `ghi-can-nang-screen.tsx`, dựng theo khuôn các màn check-in
vì thiết kế gốc chỉ có nhiệm vụ mà không có màn. Ghi nhận trực tiếp, **không gửi PT duyệt** (N16). Từ trên xuống:

| Khối | Nội dung |
| --- | --- |
| Đầu màn | "Ghi cân nặng", dòng phụ tên lộ trình |
| Thẻ nhiệm vụ | Tên nhiệm vụ (kèm tuần) và mô tả chu kỳ |
| Dải "đã ghi" | Chỉ khi đã ghi hôm nay: giờ ghi, số kg, "bạn có thể sửa lại bên dưới" |
| Cân nặng hôm nay | Ô số kg ở giữa, nút − và + đổi 0,1 kg; gõ tối đa 3 chữ số và 1 chữ số thập phân. Dưới là dòng so với lần cân trước (hoặc "Đây là lần cân đầu tiên của lộ trình") và dòng còn bao nhiêu tới mục tiêu (hoặc "Bạn đã đạt mục tiêu") |
| Ảnh cân nặng | Một ảnh tùy chọn: chụp hoặc chọn từ thư viện |
| Ai xem được ảnh | Lộ trình tự tạo không có mục này. Chỉ hiện khi đã chọn ảnh: "Chỉ mình tôi" (mặc định) hoặc "Cho PT xem", cùng khối với HV-08b |
| Nút | "Lưu cân nặng", hoặc "Cập nhật cân nặng" khi đã ghi |
| Giải thích | "PT xem trong tiến độ": cân nặng ghi thẳng vào tiến độ, không cần PT duyệt |

| Thao tác | Đích |
| --- | --- |
| Lưu | Quay về màn trước, toast "Đã ghi cân nặng x kg"; nhiệm vụ thành đã xong, PT không nhận thông báo. Số ngoài khoảng 20 đến 300 kg thì báo lỗi dưới ô, không lưu; server từ chối (hết ngày đến hạn, lộ trình đã đóng) thì báo trên nút, ở lại màn |

Ghi lại trong ngày thì sửa bản đã ghi. Dòng mục tiêu chỉ hiện khi thành viên có đủ cân nặng đầu và đích; chưa có màn đặt hai số này
nên lộ trình tạo từ app hiện không có dòng đó. Ảnh cân nặng theo chế độ xem học viên chọn (mặc định chỉ học viên xem). Lưu cân nặng cũng cập nhật cân nặng ở hồ sơ, giữ nguyên chiều cao; nếu người dùng bật công khai chỉ số thì cân nặng này hiện theo hồ sơ, và phần giải thích cuối màn có một câu báo điều đó (chữ mới, chờ thiết kế).

### HV-08b Ghi ảnh cơ thể (tự dựng)

Điểm vào: nhiệm vụ ảnh cơ thể ở HV-01. **Trên app:** `ghi-anh-co-the-screen.tsx`. Ghi nhận trực tiếp, không gửi PT duyệt (N16). Từ trên xuống:

| Khối | Nội dung |
| --- | --- |
| Đầu màn, thẻ nhiệm vụ, dải "đã ghi" | Như HV-08a; dải "đã ghi" nói có thể thay ảnh hoặc đổi chế độ xem |
| Ảnh cơ thể | Ảnh mốc trước (trái) cạnh ảnh mới (phải), nhãn "Tuần n" trên mỗi ảnh, để chụp cùng góc. Chưa có ảnh mới thì cột phải là "Chụp ảnh" và "Chọn từ thư viện"; chưa có mốc trước thì cột trái báo đây là mốc đầu tiên. Dòng gợi ý chụp cùng góc, ánh sáng, khoảng cách |
| Ghi chú | Không bắt buộc, tối đa 300 ký tự, có bộ đếm |
| Ai xem được ảnh | Lộ trình tự tạo không có mục này. Hai lựa chọn "Chỉ mình tôi" (mặc định) và "Cho PT xem" (N33), kèm dòng giải thích |
| Nút | "Lưu ảnh cơ thể", hoặc "Cập nhật ảnh cơ thể" khi đã ghi. Chưa chọn ảnh thì báo "Chọn một ảnh cơ thể" |

| Thao tác | Đích |
| --- | --- |
| Lưu | Quay về màn trước, toast "Đã lưu ảnh cơ thể"; nhiệm vụ thành đã xong, PT không nhận thông báo. Ảnh vào HV-07b và tab Tiến độ của PT-03 |

Mở lại trong ngày thì thay được ảnh, ghi chú và chế độ xem. Đổi chế độ xem ảnh của ngày trước ở HV-07b.

### HV-09 Lộ trình tự tạo (chưa làm)

Không phải một màn riêng mà là một cách dùng các màn có sẵn (N60, N61, N64):

- **Tạo:** nút "Tạo lộ trình" ở PT-01 mở PT-02. Người chưa phải PT đã xác minh thấy ô "Học viên tham gia" cố định là chính mình,
  chỉ đọc. PT đã xác minh chọn dòng "Tôi" ở đầu danh sách. Tạo xong người tạo vào thẳng lộ trình, không có lời mời.
- **Quản lý:** lộ trình hiện ở PT-01 với nhãn "Tự tạo"; PT-03 dùng để sửa kế hoạch, đóng lộ trình, xem check-in. Không có PT-04,
  PT-05 vì check-in gửi là duyệt luôn (N49).
- **Làm nhiệm vụ:** lộ trình cũng hiện ở HV-01, HV-02 như lộ trình PT tạo. Người tạo sửa được cả check-in đã duyệt.
- Hạn mức số lần và độ dài hiện chưa áp, backend kiểm ở một chỗ để bật sau (N50).

## 4. Luồng PT

### PT-01 Lộ trình tôi quản lý

Điểm vào: tab Lộ trình, sub-tab "Lộ trình tôi quản lý" (hiện cho mọi người: nơi quản lý lộ trình mình tạo, kể cả lộ trình tự tạo); thông báo có check-in mới. Bỏ hàng chip ở đầu màn (N9). **Trên app:**
`lo-trinh-screen.tsx`, sub-tab thứ hai. Từ trên xuống:

| Khối | Nội dung |
| --- | --- |
| Ba ô thống kê | **Chỉ hiện với PT đã xác minh** (N65). Số học viên (không đếm bản thân), số check-in cần duyệt (chỉ bữa ăn và buổi tập, N16; không có bản của lộ trình tự tạo), số lịch tập hôm nay (có đếm lộ trình tự tạo); tính trên danh sách đang lọc. Ô "check-in cần duyệt" có viền màu và mũi tên để biết bấm được |
| Nút "Tạo lộ trình" | Hiện cho mọi người (N60) |
| Bộ lọc (N27) | Ô chọn trạng thái (Đang hoạt động, Hoàn thành, Thất bại) và bộ chọn tháng (bảng 12 tháng, mũi tên đổi năm). Mặc định: đang hoạt động, tháng hiện tại. Dưới là dòng "n lộ trình" |
| Thẻ lộ trình | Lộ trình đơn: ảnh và tên học viên. Lộ trình nhóm: ảnh ghép tối đa 4 thành viên và "Nhóm n người". Lộ trình tự tạo: ảnh và tên của chính mình kèm nhãn "Tự tạo". Tiếp theo: tên lộ trình, nhãn "n check-in chờ duyệt", menu `...`, nhãn trạng thái khi đã đóng, "Thời gian đã qua" kèm %, nhãn "Còn n ngày" hoặc "Hết hạn hôm nay" khi sắp hết (tính theo ngày Việt Nam, không theo múi giờ máy), lý do đóng (nếu đã đóng), nhiệm vụ tiếp theo (hoặc cảnh báo "Đã quá hạn"), nút "Xem chi tiết" |

Dòng nhiệm vụ trên thẻ chỉ có ở lộ trình đang chạy và chỉ xét bữa ăn, buổi tập. "Đã quá hạn": nhiệm vụ đến hạn gần nhất (trong 7 ngày)
của một người đang tham gia không có check-in; ai đã check-in nhiệm vụ đến hạn sau đó thì hết cảnh báo. Không quá hạn thì hiện
"Nhiệm vụ tiếp theo": nhiệm vụ gần nhất trong 7 ngày tới còn người chưa gửi.

Ngưỡng "sắp hết" trên app tạm là 7 ngày, chờ quyết định (M20).

| Thao tác | Đích |
| --- | --- |
| "Tạo lộ trình" | PT-02; có nháp thì PT-02 nạp sẵn nháp (N22, N53) |
| "Xem chi tiết" trên thẻ | PT-03 |
| Bấm ô "check-in cần duyệt" | PT-05, mọi lộ trình đang chạy (N43) |
| Đổi trạng thái hoặc tháng | Lọc lại danh sách và ba ô thống kê |
| Bấm ô "lịch tập hôm nay" | Chưa có thiết kế |
| Menu `...` trên thẻ | Chưa có thiết kế; trên app thẻ chưa có nút này |
| Chuyển sub-tab "Lộ trình của tôi" | HV-01 |

Trạng thái trống: ở bộ lọc mặc định (đang hoạt động, tháng này) hiện "Chưa có lộ trình nào đang chạy" kèm nút "Tạo lộ trình"; đã đổi trạng thái hoặc tháng thì hiện "Không có lộ trình nào ở bộ lọc này" kèm nút "Xóa bộ lọc" đưa về bộ lọc mặc định. Người chưa phải PT đã xác minh vẫn tạo được lộ trình
tự tạo (HV-09).

### PT-02 Tạo lộ trình

Điểm vào: PT-01 nút "Tạo lộ trình". Đang có nháp thì mở màn là hỏi "Soạn tiếp bản nháp?": **Soạn tiếp** nạp sẵn, **Xóa nháp** xóa trên server rồi vào form trống (nút Back của Android rời màn, nháp giữ nguyên). **Trên app:** `tao-lo-trinh-screen.tsx`, tạo qua
API. Một form cuộn, năm khối:

| Khối | Trường | Ghi chú |
| --- | --- | --- |
| Thông tin cơ bản (nhãn ở dòng trên, ô nhập ở dòng dưới, cả PT-06) | Ảnh bìa (một ảnh, không bắt buộc, đứng đầu khối, rộng hết khối, tỉ lệ 95:28, chỉ chọn từ thư viện), Tên lộ trình (tối đa 100 ký tự), Mục tiêu, Ngày bắt đầu, Thời gian, Học viên tham gia (đều bắt buộc) | Mục tiêu chọn từ danh mục `muc_tieu_tap_luyen`. Ngày bắt đầu từ hôm nay trở đi, bộ chọn ngày hiện thứ (N34, N67). Thời gian: 1, 2, 3, 4 hoặc 6 tháng (4 đến 24 tuần); dưới ô hiện "Lộ trình sẽ kết thúc vào …" tự tính, không sửa (N67). Học viên tham gia (N60 đến N62): người chưa phải PT đã xác minh không thấy ô này mà thấy câu nói rõ lộ trình dành cho chính họ, và cũng không có nút "Nhập"; PT đã xác minh chọn từ **danh sách bạn bè** (N25, N63) có dòng "Tôi" ở đầu, hiện dạng chip có nút xóa. Chọn "Tôi" thì không chọn thêm ai. Một người là lộ trình đơn, từ hai người là nhóm; không có ô chọn loại. Mục tiêu tăng hoặc giảm thì có thêm "Cân nặng hiện tại" và "Cân nặng mục tiêu" (kg, không bắt buộc, nhập thì nhập cả hai) |
| Kế hoạch dinh dưỡng | Hộp tick và giờ cho từng bữa (mặc định sáng, trưa, tối; nút "Thêm bữa", tối đa 6, xếp theo giờ, N40); dưới tên bữa là tóm tắt "~550 kcal • món ăn" (có phần nào hiện phần đó) hoặc nhắc "Chưa đặt món" | Mũi tên `>` ở mỗi bữa mở PT-02a (N21) |
| Kế hoạch tập luyện | Hàng chip chọn tuần (số tuần theo Thời gian; tuần đã sửa riêng có chấm). Dải giải thích: Tuần 1 là bản các tuần sau tự theo; tuần khác đang theo Tuần 1 hoặc đã sửa riêng (kèm nút "Đặt lại" về theo Tuần 1). Hàng thứ T2 đến CN để bật buổi tập, buổi mới điền sẵn 60 phút. Mỗi buổi: thứ, tên buổi (tối đa 60 ký tự), giờ; dưới là tóm tắt "3 bài • 60 phút • nhóm cơ" hoặc "Chưa đặt bài tập" | Mũi tên `>` ở mỗi buổi mở PT-02b (N20, N29). Thay hàng "Buổi tập" trong "Kế hoạch hằng ngày" của thiết kế gốc |
| Theo dõi định kỳ | Hộp tick bật, tắt từng mục; cân nặng 1, 2 hoặc 3 lần mỗi tuần; ảnh cơ thể mỗi tuần, mỗi 2 tuần hoặc mỗi 4 tuần | Mặc định cân nặng 2 lần/tuần, ảnh mỗi 2 tuần (N4). PT không chọn thứ, hệ thống tự chia (N17) |
| Ghi chú cho học viên (người chưa phải PT đã xác minh: "Ghi chú") | Văn bản, tối đa 300 ký tự, có bộ đếm | Học viên thấy ở lộ trình và ở HV-01a |

**Còn thiếu so với quyết định (chưa có trên app):** lời nhắn cho học viên (HV-01a có hiện, form chưa có ô).

| Thao tác | Đích |
| --- | --- |
| "Tạo lộ trình" | Kiểm các ô bắt buộc (báo dưới từng ô, cuộn tới lỗi đầu tiên; sửa đúng thì lỗi tự mất). Phải có ít nhất một bữa ăn, một buổi tập hoặc một mục theo dõi định kỳ; bữa ăn phải có tên; có cân nặng mục tiêu thì "Giảm mỡ" phải thấp hơn, "Tăng cơ" phải cao hơn hiện tại. Hợp lệ thì tạo lộ trình và **gửi lời mời** cho học viên đã chọn; học viên chấp nhận mới tham gia (N23). Không mời thêm được sau khi tạo (N63). Lộ trình tự tạo thì người tạo vào thẳng, không có lời mời. Đích: PT-03 của lộ trình vừa tạo. Trên app đã làm vậy. Trong lúc tạo có lớp chờ chặn thao tác, đếm ảnh đang tải và thanh tiến độ |
| Nút biểu tượng đánh dấu cạnh trái nút "Tạo lộ trình" (lưu nháp) | Lưu nháp lên server, mỗi người một nháp (N53), **ở lại PT-02**. Nháp chỉ người soạn thấy. Giữ cả form và ảnh đã chọn; lưu xong hiện "Đã lưu nháp lúc HH:mm", tự ẩn sau 5 giây |
| "Nhập" ở góc phải | Mở bảng "Nhập từ lộ trình khác": mọi lộ trình mình quản lý, mọi trạng thái và mọi tháng, cuộn xuống tải thêm. Mỗi dòng có biểu tượng trạng thái (chấm trong vòng tròn: đang hoạt động; dấu tích: đã hoàn thành; dấu x: thất bại) và tên; dòng dưới là số tuần và tên học viên, dài thì cắt bằng "…". Chọn một lộ trình thì điền tên, mục tiêu, thời gian, ảnh bìa, bữa ăn, lịch tập, theo dõi định kỳ, ghi chú theo bản kế hoạch mới nhất của nó; học viên và ngày bắt đầu giữ nguyên. Đang điền dở thì hỏi trước khi thay. Mục tiêu đã ẩn khỏi danh mục thì để trống. Ảnh được chép thành tệp mới nên tính vào hạn mức tải lên trong ngày. Bố cục bảng chờ thiết kế |
| Mũi tên `>` ở từng bữa | PT-02a |
| "Thêm bữa" | Tạo bữa mới rồi mở PT-02a |
| Bật một thứ, hoặc mũi tên `>` ở một buổi | PT-02b |
| Quay lại khi đã nhập dở | Thoát về PT-01. Nháp đã lưu vẫn còn; đã đổi so với lúc mở form hoặc lần "Lưu nháp" gần nhất thì hỏi "Bỏ thay đổi?" như HV-04; bỏ thì bữa ăn, lịch tập đã sửa ở màn con cũng trở về bản đó (nội dung hộp hỏi tự dựng, chờ thiết kế) |

Đang có lộ trình chưa kết thúc thì không tạo thêm cho mình được: người chưa phải PT đã xác minh thấy thông báo và nút "Xem lộ trình đang có" ngay khi mở màn, thay cho form; PT đã xác minh thấy lỗi dưới ô học viên khi chọn "Tôi".

Trường hợp biên: PT chưa có bạn nào thì danh sách chọn trống, cần lời giải thích và lối sang kết bạn (chưa có thiết kế).

### PT-02a Chi tiết bữa ăn (màn con của PT-02, tự thiết kế)

Điểm vào: dấu `>` của một bữa ở PT-02 (N21), hoặc nút "Thêm bữa". Trên app: `dat-bua-an-screen.tsx`. Màn con: có nút quay lại, không có thanh dưới (N10). Chưa có thiết kế gốc; app dựng theo đề xuất ở N37. Bữa **lặp mỗi ngày**, không có thực đơn riêng theo ngày. Từ trên xuống:

| Khối | Nội dung |
| --- | --- |
| Thông tin bữa ăn | Tên bữa (bắt buộc, tối đa 40 ký tự, N40; trống thì báo dưới ô và "Xong" không rời màn). Giờ ăn, cùng một giá trị với giờ ở hàng bữa ăn của PT-02 (đổi một nơi thì cả hai cập nhật). Năng lượng: số kcal PT nhập tay, tối đa 4 chữ số, chỉ nhận chữ số (N30) |
| Món ăn | Mô tả một ô nhiều dòng, tối đa 300 ký tự (N6): món ăn kèm ghi chú món ưu tiên hoặc điều cần tránh (N30), có bộ đếm ký tự. Ảnh món ăn: một ảnh tùy chọn, "Chụp ảnh" hoặc "Chọn từ thư viện", có nút xóa |

| Thao tác | Đích |
| --- | --- |
| Sửa bất kỳ ô nào | Ghi ngay vào form PT-02, không có nút lưu riêng |
| "Xong" hoặc quay lại | Về PT-02; dữ liệu bữa được giữ trong form (chưa thành lộ trình cho đến khi bấm "Tạo lộ trình") |
| Nút thùng rác cạnh trái "Xong" (xóa bữa) | Hỏi xác nhận; đồng ý thì về PT-02, bỏ bữa khỏi kế hoạch |

Dữ liệu này là "Kế hoạch bữa" học viên thấy ở HV-04: mô tả món, kcal (hiện dạng "~550 kcal" dưới tên món), ảnh. Không có P, C, F (N37).

### PT-02b Chi tiết buổi tập (màn con của PT-02, tự thiết kế)

Điểm vào: dấu `>` của một buổi ở khối "Kế hoạch tập luyện" của PT-02 (N20). Trên app: `dat-buoi-tap-screen.tsx`. Màn con: có nút quay lại, không có thanh dưới. Chưa có thiết kế gốc; app dựng theo đề xuất ở N37 và theo cái học viên thấy ở HV-06. Mở cho **một buổi trong một tuần** (tiêu đề phụ "Tuần n • Thứ x"). Từ trên xuống:

| Khối | Nội dung |
| --- | --- |
| Dải thông báo (từ Tuần 2 trở đi) | Tuần đang theo Tuần 1 ("sửa ở đây sẽ tách riêng tuần này") hoặc đã sửa riêng (N29) |
| Thông tin buổi tập | Tên buổi (ví dụ Upper A), nhóm cơ, giờ tập, thời lượng (phút). Tên và giờ là cùng giá trị với hàng buổi tập ở PT-02 |
| Bài tập | Danh sách đánh số. Mỗi bài: tên (PT tự gõ), số set, số lần (chữ tự do như "8–10 rep", "45 giây"), ảnh minh họa tùy chọn, link hướng dẫn `https` tùy chọn (N41), nút đưa lên, đưa xuống (nút ở đầu, ở cuối bị tắt) và xóa. Nút "Thêm bài tập" (mặc định 3 set, 10 rep) |

| Thao tác | Đích |
| --- | --- |
| Sửa bất kỳ ô nào | Ghi ngay vào form PT-02. Lúc tạo: sửa Tuần 1 thì các tuần chưa sửa riêng đổi theo; sửa ở tuần khác thì tách riêng tuần đó. Sau khi lộ trình đã tạo, mỗi tuần là một bản độc lập, sửa Tuần 1 không đổi tuần khác (N51) |
| "Xong" hoặc quay lại | Về PT-02, buổi tập được giữ trong form |
| Nút thùng rác cạnh trái "Xong" (xóa buổi) | Hỏi xác nhận; đồng ý thì về PT-02, bỏ buổi khỏi tuần đang sửa. Lúc tạo mà xóa ở Tuần 1 thì các tuần đang theo Tuần 1 cũng mất buổi đó, hộp hỏi nói rõ |

Chưa có: tải tệp video hướng dẫn (N29, N41), danh sách bài tập có sẵn để chọn (M14), kéo thả đổi thứ tự (đang dùng nút lên, xuống).

### PT-03 Chi tiết lộ trình học viên

Điểm vào: PT-01 "Xem chi tiết", PT-02 sau khi tạo, thông báo check-in. Trên app: `chi-tiet-lo-trinh-hoc-vien-screen.tsx` (route `/chi-tiet-hoc-vien`). Dùng chung cho **lộ trình đơn và nhóm** (M17). Nút `...` ở góc phải; ba tab Hôm nay, Tiến độ, Kế hoạch trên một dòng (dài quá thì cuộn ngang; cùng kiểu tab với HV-02); thanh hành động dưới cùng, chỉ hai nút "Chỉnh sửa kế hoạch" và "Nhắn tin". Không có tab Check-in: check-in chờ duyệt nằm ở tab Hôm nay, mọi bản đã gửi xem ở lịch sử check-in của tab Tiến độ.

**Đầu màn:** cùng kiểu thẻ với HV-02: ảnh bìa phủ đầu thẻ, tên lộ trình nằm trên ảnh (lớp tối ở đáy); bên dưới là học viên và PT phụ trách (lộ trình đơn: ảnh, tên học viên | ảnh, tên PT), "Tuần n/tổng" kèm thanh và "Thời gian đã qua: n%". Lượt tham gia của học viên là vòng màu quanh ảnh đại diện (xanh: đang tham gia, vàng: chờ chấp nhận) nên mỗi bên chỉ hai dòng; lộ trình tự tạo không có vòng. Lộ trình nhóm thay phần học viên bằng "Nhóm n người" (ảnh đại diện xếp chồng, mỗi người một vòng màu, "m đang tham gia"); bấm vào mở danh sách thành viên, mỗi người có nhãn trạng thái thành viên (mục 5; N59). Học viên không tự rời được (N55) nên không có nhãn "Đã rời". Lộ trình đã đóng thêm nhãn trạng thái và dải thông báo "chỉ xem" kèm lý do đóng (N28).

**Tab Hôm nay** (N38):

| Khối | Nội dung |
| --- | --- |
| Lịch trình hôm nay | Danh sách **chung** cho cả lộ trình. Mỗi dòng: biểu tượng (buổi tập đã xong thì dấu tick; bữa ăn giữ biểu tượng bữa ăn dù đã check-in), tên, dòng phụ, nhãn trạng thái **của cả nhóm**. Lộ trình nhóm có thêm ảnh đại diện nhỏ của những người đã check-in |
| Check-in (n) | Chỉ bữa ăn và buổi tập (N16). Mỗi dòng: tên, thời điểm, nút "Xem"; lộ trình nhóm ghi thêm tên học viên. Ẩn khi không có bản nào |
| Hoạt động gần đây | Các việc vừa xảy ra, mới nhất trước, trang đầu 10 dòng: học viên tham gia hoặc từ chối lời mời, gửi check-in, PT duyệt hoặc yêu cầu bổ sung, lộ trình đóng. Chỉ có tên người và tên nhiệm vụ, không có ảnh, ghi chú, nhận xét hay số đo. Việc hết hạn tự đóng hiện dưới tên "Hệ thống". Ẩn khi chưa có việc nào hoặc chưa tải được. API `GET /lo-trinh/{id}/hoat-dong` có phân trang, chỉ người quản lý xem. Chưa có: sửa kế hoạch, ghi cân nặng và ảnh cơ thể (không lưu lúc xảy ra, hoặc là số đo riêng tư), nút "Xem thêm" |
| Check-in gần đây | Tối đa 3 bản đã đánh giá (Đã duyệt, Cần bổ sung) của những ngày gần nhất; bấm một dòng mở PT-04. Ẩn khi chưa có |

**Tab Tiến độ:** dùng chung nội dung với tab Tiến độ của HV-02 (`noi-dung-tien-do.tsx`): khối mục tiêu, cân nặng, số liệu, ảnh cơ thể theo mốc, đánh giá của PT, nhưng cho **một học viên**; lộ trình nhóm có hàng chip chọn thành viên (người đang tham gia, đã kết thúc hoặc bị chấm dứt, nên lộ trình đã đóng vẫn xem được). Bấm vào cân nặng, ảnh theo mốc hoặc lịch sử check-in thì mở HV-07a, HV-07b, HV-07c của chính học viên đó (truyền `hocVienId`). Chỉ ảnh học viên để "Cho PT xem" mới hiện; ảnh "Chỉ mình tôi" không hiện và có dòng ghi số ảnh bị ẩn (N33).

**Tab Kế hoạch:** chỉ xem, cùng nội dung với tab Kế hoạch của HV-02 (`NoiDungLoTrinh`): mục tiêu, kế hoạch dinh dưỡng và lịch tập dạng dòng gọn, bấm một dòng để mở món hoặc các bài tập. Sửa ở nút "Chỉnh sửa kế hoạch".

**Trên app (check-in):** khối chờ duyệt đọc từ API, cũ trước, đếm theo tổng của server và có "Xem thêm"; tải lỗi thì báo kèm "Thử lại".

**Nhãn trạng thái nhiệm vụ chung:** Đã hoàn thành (khi mọi thành viên đang tham gia đã check-in; người chưa chấp nhận, đã từ chối hoặc không còn tham gia thì không chặn), Chờ check-in (trong khung mà chưa đủ người), Sắp tới HH:mm, Ngày mai (API chỉ trả việc hôm nay nên chưa dùng), Quá hạn (qua khung mà chưa đủ người). Người vào sau khi khung đóng không tính vào nhiệm vụ đó; việc đã qua khung mà không ai phải làm thì không liệt kê. Dòng phụ: mô tả khi chưa ai check-in, "n/m đã check-in" khi nhóm mới có một phần, "Cả nhóm đã check-in" hoặc "Đã check-in" khi xong.

| Thao tác | Đích |
| --- | --- |
| Bấm nút "Xem" của một check-in chờ duyệt | PT-04 (đánh giá, hoặc xem lại nếu đã xử lý) |
| "Duyệt nhanh" ở khối "Check-in chờ duyệt" | PT-05, chỉ lộ trình này (N43) |
| Ô "Buổi tập hoàn thành", "Bữa ăn đã check" ở tab Tiến độ | Lịch sử check-in của học viên (HV-07c) |
| Bấm vào dòng "Nhóm n người" | Mở, đóng danh sách thành viên |
| Chip thành viên ở tab Tiến độ | Đổi sang tiến độ của người đó |
| "Chỉnh sửa kế hoạch" | PT-06: form giống PT-02 với dữ liệu hiện có. Lịch (bữa ăn, lịch tập, theo dõi định kỳ) áp dụng **từ ngày mai**, hôm nay và quá khứ giữ nguyên (N52); tên, ghi chú, ảnh bìa, mục tiêu đổi ngay (N73). Khóa khi lộ trình đã đóng; đổi lịch vào ngày cuối của lộ trình thì server từ chối và báo lỗi trên form |
| "Nhắn tin" | Lộ trình đơn: cuộc trò chuyện 1-1 với học viên. Lộ trình nhóm: Nhóm chat của lộ trình. Lộ trình tự tạo: nút mờ vì không có ai để nhắn |
| Menu `...` | "Đóng lộ trình" (chỉ khi lộ trình đang chạy), mở hộp xác nhận |
| Hộp "Đóng lộ trình?" | PT chọn Hoàn thành hoặc Thất bại (đề xuất cho M19), **bắt buộc nhập lý do** tối đa 300 ký tự (N28). Xác nhận: lộ trình đóng, chỉ còn xem; thành viên đang tham gia chuyển "Đã kết thúc", lời mời còn chờ bị hủy (N55); người đang tham gia và người có lời mời bị hủy được thông báo (không báo người đóng, và không ghi lý do trong thông báo; người có lời mời nhận câu nói lời mời không còn hiệu lực). Hộp nói "học viên sẽ nhận thông báo" (hoặc "cả n học viên") chỉ khi có người được báo; lộ trình tự tạo hoặc chưa ai tham gia thì chỉ nói lộ trình sẽ chỉ để xem; không có lý do thì không đóng được; server từ chối thì giữ hộp, giữ lý do và hiện lỗi |

Chưa có thiết kế gốc cho danh sách thành viên và hộp đóng lộ trình; app dựng theo đề xuất ở N38. Đánh giá ở PT-04 mở từ màn này xong thì có banner "Đã gửi đánh giá cho học viên" ở đầu màn, đóng được; banner chỉ hiện ở đúng lộ trình đó, đánh giá qua PT-05 không có banner. Thiết kế gốc (phần 14 của tài liệu thiết kế) còn vẽ khối "Cập nhật cân nặng" trong check-in chờ duyệt; trái với N16 nên không làm.

### PT-04 Đánh giá check-in

Điểm vào: PT-03 (nút "Xem" ở khối "Check-in chờ duyệt", hoặc một dòng ở tab Check-in), "Xem chi tiết" ở PT-05. Trên app: `danh-gia-check-in-screen.tsx`. Chỉ cho check-in **bữa ăn và buổi tập** (N16). Đọc và đánh giá qua API; server kiểm số phiên bản, một lần đánh giá và lộ trình còn chạy; đánh giá thêm một dòng vào "Hoạt động gần đây". Từ trên xuống:

| Khối | Nội dung |
| --- | --- |
| Thẻ kế hoạch | Bữa hoặc buổi tập **theo kế hoạch lúc check-in**, không phải kế hoạch mới sau khi sửa (K5) |
| Kết quả học viên báo | Bữa ăn: Đã ăn hoặc Bỏ bữa. Buổi tập: Đã tập, Tập một phần hoặc Nghỉ tập |
| Bài tập (chỉ buổi tập) | Danh sách bài, bài nào học viên đã tick, "Đã hoàn thành x/y bài" |
| Học viên gửi | Tên, giờ gửi, ảnh (bữa ăn tối đa 3; buổi tập một ảnh), ghi chú của học viên. Lộ trình nhóm cho biết rõ của ai |
| Nhận xét của PT | Ô nhiều dòng tối đa 300 ký tự (N6), có bộ đếm |

Thiết kế gốc chỉ vẽ cho bữa ăn; buổi tập dựng theo màn chi tiết check-in buổi tập của học viên (HV-06) (N39).

| Nút | Hệ quả |
| --- | --- |
| "Duyệt" | Nhận xét **tùy chọn**. Quay về màn trước (mở từ PT-03 thì có banner "Đã gửi đánh giá cho học viên", đóng được), check-in thành "Đã duyệt", số "chờ duyệt" giảm (cả ở thẻ PT-01), mục "Hoạt động gần đây" thêm dòng. Học viên thấy nhận xét ở HV-05, không sửa được nữa |
| "Yêu cầu bổ sung" | Nhận xét **bắt buộc** (không có thì báo "Nhập nội dung cần học viên bổ sung"). Check-in thành "Cần bổ sung"; học viên thấy ở HV-05 và sửa được (N13) |
| "Nhắn tin học viên" | Mở cuộc trò chuyện 1-1 với học viên (phần 15 của tài liệu thiết kế) |

**Xem lại (không có nút đánh giá):**
- Check-in **đã duyệt**: hiện nhận xét đã gửi và ghi học viên không sửa được nữa.
- Check-in **cần bổ sung**: hiện nhận xét đã gửi và ghi "Đang chờ học viên bổ sung"; PT đánh giá tiếp khi học viên gửi lại.
- **Lộ trình đã đóng** (N28): mọi check-in chỉ xem.

**Học viên sửa trong lúc PT đang xem (N13):** mỗi check-in có số phiên bản. Bấm Duyệt hoặc Yêu cầu bổ sung khi bản đã đổi thì **không ghi**, hiện "Học viên vừa sửa check-in này. Hãy xem lại nội dung mới rồi đánh giá."; sau khi PT xem lại, bấm lần nữa thì ghi. Một check-in chỉ nhận một đánh giá: gửi lần hai (ví dụ do mạng chậm) thì báo "Check-in này đã được đánh giá."

### PT-05 Duyệt nhanh check-in (N43, tự thiết kế)

Điểm vào: ô "check-in cần duyệt" ở PT-01, hoặc "Duyệt nhanh" ở PT-03 (lọc sẵn một lộ trình). Chip lọc Tất cả, Bữa ăn, Buổi tập. Trên app: `duyet-nhanh-screen.tsx`.
Hàng chờ gửi trước đứng trước, tải từng trang 20 bản kèm nút "Xem thêm"; chip lọc chỉ lọc trong phần đã tải.
Mỗi thẻ: ô chọn, học viên, lộ trình, tên bữa hoặc buổi, giờ gửi, kết quả học viên báo, ảnh lớn, ghi chú.

| Thao tác | Đích |
| --- | --- |
| "Duyệt" | Duyệt ngay, thẻ biến mất. Học viên vừa sửa thì không ghi, báo và hiện bản mới để bấm lại |
| "Cần bổ sung" | Hiện ô nhận xét bắt buộc, gửi thì thẻ biến mất |
| Chọn nhiều rồi "Duyệt (n)" ở thanh cuối màn | Hộp xác nhận, duyệt các bản đã chọn đúng nội dung lúc chọn; bản học viên vừa sửa, đã được đánh giá hoặc thuộc lộ trình vừa đóng bị bỏ qua và báo lại. Chưa chọn thì nút khóa |
| "Duyệt tất cả" cạnh "Duyệt (n)" | Hộp xác nhận, duyệt mọi bản đang hiện (đã tải và khớp bộ lọc), gửi mỗi lần 20 bản để không quá thời gian chờ của app. Lỗi giữa chừng thì báo số đã ghi, phần còn lại báo chưa rõ kết quả |
| Bấm ảnh | Xem toàn màn hình |
| "Xem chi tiết" | PT-04 |

### PT-06 Chỉnh sửa kế hoạch (tự dựng, chờ thiết kế)

Điểm vào: "Chỉnh sửa kế hoạch" ở PT-03 (khóa khi lộ trình đã đóng). Trên app: `sua-ke-hoach-screen.tsx` (route `/sua-lo-trinh`).
Form dựng theo PT-02, nạp kế hoạch có hiệu lực từ ngày mai, dùng lại PT-02a và PT-02b. Chỉ người tạo sửa được lộ trình mình
quản lý, kể cả lộ trình tự tạo (N32, N60).

| Khối | Nội dung |
| --- | --- |
| Dòng đầu | Ngày lịch mới bắt đầu áp dụng; hôm nay và những ngày đã qua giữ nguyên; tên, mục tiêu, ghi chú, ảnh bìa đổi ngay |
| Thông tin cơ bản | Ảnh bìa đứng đầu khối, như PT-02. Sửa được tên, mục tiêu. Chỉ đọc loại, ngày bắt đầu, thời gian, ngày kết thúc; danh sách học viên không hiện (N73) |
| Kế hoạch dinh dưỡng | Như PT-02 |
| Kế hoạch tập luyện | Chỉ các tuần từ tuần chứa ngày mai. Mỗi tuần là một bản riêng, sửa tuần này không đổi tuần khác (N51) |
| Theo dõi định kỳ, ghi chú | Như PT-02 |
| "Lưu thay đổi" | Tải ảnh mới rồi ghi. Xong thì về PT-03 với toast "Đã lưu kế hoạch. Thay đổi áp dụng từ ngày mai."; chỉ đổi tên, mục tiêu, ghi chú, ảnh bìa thì toast là "Đã lưu kế hoạch." (tự ẩn sau vài giây). Server từ chối thì giữ form và hiện lỗi. Form gửi kèm phiên bản đã nạp: lộ trình đã được sửa sau đó (máy khác) thì nhận 409 "Lộ trình vừa được sửa. Hãy mở lại để xem bản mới.", không ghi đè |

Không có lưu nháp; thoát giữa chừng thì mất phần đang sửa, form tạo đang soạn dở không bị ảnh hưởng. Tab Kế hoạch của PT-03 vẫn
hiện lịch của hôm nay, sang ngày mai mới hiện lịch mới. Thành viên đang tham gia nhận thông báo cập nhật lộ trình, gộp tối đa một
lần mỗi lộ trình mỗi ngày (N54).

## 5. Nhãn trạng thái

Gom lại để thống nhất tên khi làm giao diện. Đây là chữ trên màn hình, chưa phải tên trạng thái trong dữ liệu.

| Đối tượng | Nhãn |
| --- | --- |
| Lộ trình | Đang thực hiện; Hoàn thành (PT đóng, hoặc tự đóng khi hết hạn với lý do "Hết thời gian", N72); Thất bại (PT đóng, hoặc tự đóng khi không còn ai với lý do "Không còn học viên tham gia", N71). Tạm dừng chưa dùng (N57). Nhãn "Tự tạo" cho lộ trình tự tạo |
| Thành viên của lộ trình (PT) | Chờ chấp nhận, Đang tham gia, Đã từ chối, Đã hủy (lời mời bị hủy khi lộ trình đóng), Đã kết thúc (lộ trình đã đóng), Chấm dứt (bị chặn tài khoản) (N55, N59). App dùng đúng sáu nhãn này |
| Nhiệm vụ chung của lộ trình (PT) | Đã hoàn thành (cả nhóm), Chờ check-in, Sắp tới HH:mm, Ngày mai, Quá hạn |
| Nhiệm vụ bữa ăn, buổi tập (học viên) | Thiết kế: Sắp tới, Đến giờ check-in, Chờ check-in, Chưa tập, Đã gửi, Đã duyệt. App (khối ở HV-01): nút "Check-in ngay", dấu tick, dấu chéo, nhãn "Cần bổ sung" khi PT yêu cầu bổ sung |
| Nhiệm vụ cân nặng, ảnh cơ thể (học viên) | Thiết kế: Tối nay, Ngày mai (tùy thời điểm), Đã ghi. App: nút "Ghi ngay", dấu tick |
| Check-in (học viên) | Chờ PT duyệt, Cần bổ sung, Đã duyệt |
| Check-in (PT) | Chờ duyệt, Đã duyệt, Cần bổ sung, Quá hạn (kèm số ngày) |
| Trạng thái bữa ăn | Đã ăn, Bỏ bữa |
| Trạng thái buổi tập | Đã tập, Tập một phần, Nghỉ tập |

## 6. Điểm giao nhau giữa hai vai trò

Loại thông báo theo [12-thay-doi-schema.md](../../../database/diagrams/12-thay-doi-schema.md) phần B mục 4. Trên app, bấm thông báo
nào cũng mở đúng màn: lời mời sang HV-01a; sửa hoặc đóng lộ trình sang chi tiết lộ trình (PT, người tự tạo vào màn quản lý, học viên vào màn tiến độ); check-in mới sang PT-04; PT đánh giá sang HV-05 (bữa ăn hay buổi tập). Bấm push khi app đã tắt hẳn cũng mở đúng màn (đọc lần bấm cuối lúc vào app).

| Sự kiện | Phía kia thấy gì | Thông báo |
| --- | --- | --- |
| PT tạo lộ trình và mời học viên | Thẻ lời mời ở HV-01 | `loi_moi_lo_trinh`, đích HV-01a |
| Học viên tham gia hoặc từ chối | PT-03: nhãn thành viên đổi; nhiệm vụ của người tham gia tính từ ngày chấp nhận (N68). Không còn ai tham gia và không còn lời mời chờ thì lộ trình tự thành "Thất bại" (N71) | Có, cho PT cả khi chấp nhận và khi từ chối (N76) |
| PT sửa kế hoạch | Kế hoạch ở HV-02 đổi từ ngày mai; check-in cũ giữ nguyên | `cap_nhat_lo_trinh`, gộp tối đa một lần mỗi lộ trình mỗi ngày (N54) |
| PT đóng lộ trình, hoặc lộ trình tự hoàn thành khi hết hạn (N72) | Lộ trình sang nhóm "Đã kết thúc" ở HV-01, chỉ xem; thẻ hiện kết quả và lý do đóng | `cap_nhat_lo_trinh`, gửi riêng từng lần đóng (N54) |
| Học viên gửi check-in bữa ăn hoặc buổi tập | PT-01: số "check-in cần duyệt" tăng, thẻ có nhãn chờ duyệt; PT-03: vào khối chờ duyệt; PT-05 | `check_in`, đích PT-04 |
| Học viên sửa check-in đang chờ hoặc gửi lại sau yêu cầu bổ sung | PT-04: báo bản cũ nếu đang xem; check-in vẫn ở hàng chờ duyệt | Không, cả khi sửa bản đang chờ lẫn khi gửi lại sau yêu cầu bổ sung (N76) |
| PT duyệt hoặc yêu cầu bổ sung | HV-05: khối "Đánh giá từ PT" hoặc "Yêu cầu bổ sung từ PT"; HV-02: "Đánh giá từ PT" mới nhất | `danh_gia`, đích HV-05 |
| Học viên ghi cân nặng hoặc ảnh cơ thể | PT-03 tab Tiến độ: số đo và ảnh mới (ảnh chỉ khi "Cho PT xem"); **không** vào hàng chờ duyệt (N16) | Không (N76) |
| Đến ngày cân hoặc chụp ảnh | Nhiệm vụ ở HV-01 | `nhac_can_nang`, `nhac_anh_co_the` |
| Bỏ lỡ check-in (qua khung mà chưa gửi, N69) | PT-01: cảnh báo "Đã quá hạn" ở thẻ | Không nhắc học viên (N76) |

## 7. Mâu thuẫn trong thiết kế đã chốt

Các mâu thuẫn tìm thấy khi đọc thiết kế, và cách chốt (chi tiết trong [adr.md](adr.md)):

| # | Mâu thuẫn | Chốt |
| --- | --- | --- |
| 1 | Trạng thái bữa ăn: phần 08 có ba lựa chọn, phần 09 có hai | Hai: Đã ăn, Bỏ bữa (N3) |
| 2 | Giới hạn ghi chú check-in: 200 ký tự (phần 08), 300 ký tự (phần 09) | 300 (N6) |
| 3 | Chu kỳ cân nặng: hằng ngày (07), hằng tuần (05, 08), 2 lần/tuần (13); ảnh cơ thể: mỗi 2 tuần (13) nhưng hằng ngày ở (06, 07) | PT chọn khi tạo lộ trình, mặc định cân nặng 2 lần/tuần và ảnh mỗi 2 tuần; hệ thống chia thứ (N4, N17) |
| 4 | Bản HV-01: tổng quan một lộ trình (05) hay danh sách nhóm theo trạng thái (06) | Danh sách (N7) |
| 5 | Tên sub-tab: "Lộ trình của tôi", "Lộ trình tôi quản lý", "Tôi quản lý", "Lộ trình mẫu" | Hai tab theo phần 12, không tab mẫu (N8) |
| 6 | Hàng chip có ở HV-03 và PT-01, không có ở HV-01 | Chỉ ở Trang chủ (N9) |
| 7 | Thanh dưới ở màn check-in lúc có lúc không | Ẩn ở mọi màn con (N10) |
| 8 | Nút `+` ở giữa thanh dưới không nói mở gì | Giữ nguyên là soạn bài (N11) |
| 9 | Học viên tham gia ở PT-02 chọn một hay nhiều, một lộ trình hay mỗi người một lộ trình | Ban đầu chọn đúng một học viên (N18); sau đổi thành lộ trình đơn (một học viên) hoặc nhóm (nhiều học viên chung một lộ trình) (N24) |
| 10 | Số liệu mẫu không khớp giữa các ảnh (tuần 4 hay 5 trên 12, tên PT, giờ bữa tối 19:00 hay 20:00) | Không cần chốt; tránh chép nguyên sang dữ liệu mẫu |
| 11 | Phần 14 vẽ "Cập nhật cân nặng" trong check-in chờ duyệt của PT | Không làm: cân nặng không qua duyệt (N16) |

## 8. Chưa có thiết kế hoặc chưa làm (tổng hợp)

Chưa có màn trên app:

- HV-02 đủ thiết kế: ảnh bìa, ba số cân nặng, bốn lối tắt, bốn tab (tab Kế hoạch, Tiến độ, Ảnh chưa có thiết kế).
- HV-03 Nhiệm vụ hôm nay (dòng thời gian), "Nhắc nhở từ PT", "Check-in nhanh".
- Lộ trình tự tạo (HV-09): dùng lại PT-02, PT-03, HV-01, chưa làm.
- PT-06 Chỉnh sửa kế hoạch: thiết kế chính thức (app đang tự dựng theo PT-02).
- Ô "lịch tập hôm nay" (PT-01), xem ảnh cơ thể lớn. Ô "Tuân thủ kế hoạch" đã bấm được, mở lịch sử check-in không lọc; màn riêng cho ô này (nếu có) chờ thiết kế.
- Menu `...` ở thẻ lộ trình (HV-01, PT-01) và HV-02.

Có màn nhưng còn thiếu so với quyết định:

- PT-02: loại đơn hoặc nhóm, ngày bắt đầu và kết thúc, danh sách bạn tải dần, hộp hỏi dùng nháp, nút lưu nháp, bảng "Nhập từ lộ trình khác", lời nhắn.
- PT-02b: tải tệp video hướng dẫn (N29, N41), danh sách bài tập có sẵn (M14), kéo thả đổi thứ tự.

Tự dựng, chờ thiết kế chính thức: HV-01a, HV-05 buổi tập, HV-07a, HV-07b, HV-07c, HV-08a, HV-08b, PT-02a, PT-02b, PT-03 (tab Kế hoạch,
Tiến độ, Check-in, danh sách thành viên, hộp đóng lộ trình), PT-04 (buổi tập, xem lại, báo học viên vừa sửa), PT-05.

Mọi màn: trạng thái đang tải, lỗi, mất mạng; hộp xác nhận khi thoát giữa chừng đã có ở check-in bữa ăn, buổi tập và tạo lộ trình, chưa có ở các form còn lại (sửa kế hoạch, ghi cân nặng, ghi ảnh cơ thể, PT-02a, PT-02b).

## 9. Việc viết tiếp ngoài luồng màn hình

Các tài liệu sau đặt cạnh file này trong `docs/business/lo-trinh/`:

- Vòng đời lộ trình, thành viên và check-in (trạng thái, ai chuyển, khi nào, hạn check-in, quá hạn; quy tắc chia thứ cho cân nặng và ảnh, N17).
- Quy tắc và phân quyền (ai tạo, sửa, duyệt; kiểm theo thành viên lộ trình `lo_trinh_thanh_vien`; quyền xem ảnh cơ thể; lộ trình tự tạo).
- Nội dung và dữ liệu từng màn (trường, kiểm tra hợp lệ, giới hạn ảnh và ký tự).
- Thông báo (sự kiện, người nhận, nội dung, đích bấm).
- Trường hợp biên (check-in trễ, bỏ buổi, sửa kế hoạch giữa chừng, người vào muộn ở lộ trình nhóm, học viên đã có lộ trình đang chạy với cùng PT).
