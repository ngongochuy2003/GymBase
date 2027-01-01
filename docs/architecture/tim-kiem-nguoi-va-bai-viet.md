# Tìm kiếm người và bài viết

> **Ngày viết:** 27/12/2026 · **Trạng thái:** đã triển khai · **Đối chiếu code:** ffe95a2 · **Cập nhật:** 28/12/2026

Một chức năng tìm kiếm cho cả người và bài viết trên app mobile. Phần 1 là nghiệp vụ, phần 2 là phương án triển khai, phần còn lại là tài liệu chuyên môn để tra khi cần.

Quy mô thiết kế: **30 đến 100 nghìn bài viết**.

## 1. Nghiệp vụ

### 1.1. Phạm vi

| Có trong đợt này | Để sau |
| --- | --- |
| App mobile, người dùng đã đăng nhập | Web quản trị, khách chưa đăng nhập |
| Tìm người (học viên, PT) và bài viết | Tìm bình luận, tin nhắn, hội thoại, nhóm |
| Lịch sử tìm kiếm | Xu hướng, gợi ý kết bạn |
| Lọc người theo vai trò | Lọc theo ngày, khu vực, loại bài |
| Bài mới nhất trước | Xếp theo độ liên quan hoặc độ nổi bật |

### 1.2. Luồng sử dụng

```mermaid
flowchart TD
    A[Kính lúp ở trang chủ] --> B[Màn Tìm kiếm: ô nhập và lịch sử]
    B -->|gõ từ 2 ký tự| C[Gợi ý người]
    B -->|bấm mục lịch sử| E
    C -->|bấm một người| D[Hồ sơ]
    C -->|bấm tìm| E[Ba tab: Tất cả, Người, Bài viết]
    E --> D
    E --> F[Chi tiết bài viết]
```

### 1.3. Mở màn tìm kiếm

- Chỉ kính lúp ở **màn trang chủ** mở chức năng này.
- Kính lúp ở màn Tin nhắn không thuộc chức năng này, giữ nguyên như hiện tại.
- Vào màn thì con trỏ nằm sẵn trong ô nhập. Có nút xóa chữ và nút quay lại.

### 1.4. Từ khóa

| Quy tắc | Giá trị |
| --- | --- |
| Độ dài | 2 đến 50 ký tự, sau khi bỏ khoảng trắng đầu cuối |
| Hoa, thường và dấu | Không phân biệt: gõ `tap` ra `Tập`, gõ `d` ra `đ` |
| Nhiều chữ | Khớp nguyên cụm, đúng thứ tự: gõ "tập chân" không ra "chân tập" |
| Hashtag | Gõ `#workout` như từ khóa thường, vì hashtag nằm trong nội dung bài |
| Ký tự `%`, `_`, dấu nháy | Tìm đúng ký tự đó, không coi là ký tự đại diện |

### 1.5. Khi chưa gõ: lịch sử

- Giữ 10 mục gần nhất, mới nhất ở trên, không trùng.
- Lưu khi **bấm tìm** (lưu từ khóa) hoặc **bấm vào một người được gợi ý** (lưu người đó).
- Xóa được từng mục hoặc xóa hết.
- Lưu trên máy, riêng cho từng tài khoản, đăng xuất thì xóa.
- Chưa có lịch sử thì hiện một dòng hướng dẫn.

### 1.6. Khi đang gõ: gợi ý người

- Chỉ gợi ý người, tối đa 5 người, không gợi ý bài viết.
- Dưới 2 ký tự thì vẫn hiện lịch sử.
- Luôn có dòng "Tìm *từ khóa*" để sang kết quả.

### 1.7. Kết quả

| Tab | Nội dung |
| --- | --- |
| Tất cả | 3 người kèm nút "Xem tất cả" (sang tab Người), bên dưới là bài viết, cuộn tới đâu tải tới đó |
| Người | Danh sách người, lọc **Tất cả / PT / Học viên**, cuộn tải thêm |
| Bài viết | Danh sách bài viết, cuộn tải thêm |

Mở kết quả thì vào tab "Tất cả". Không có người khớp thì ẩn khối người ở tab "Tất cả".

### 1.8. Tìm người

- Khớp theo **tên hiển thị** và **tên người dùng** (gõ kèm `@` ở đầu như app hiển thị cũng ra). Không tìm theo email, số điện thoại.
- PT ra như mọi người, kèm nhãn "PT". Người vừa là PT vừa là học viên có nhãn PT.
- Màn Tìm PT giữ nguyên.
- Thứ tự: bạn bè, rồi người đang theo dõi, rồi người khác; trong mỗi nhóm xếp theo tên.
- Mỗi dòng: ảnh đại diện, tên hiển thị, tên người dùng, nhãn PT, trạng thái "Bạn bè" hoặc "Đang theo dõi". Bấm vào mở hồ sơ. Chưa có nút kết bạn tại chỗ.

### 1.9. Tìm bài viết

- Khớp theo **nội dung bài**. Không tìm trong bình luận, không lấy bài theo tên tác giả.
- Chỉ bài đã đăng.
- Mới nhất trước.
- Hiển thị và tương tác (thích, bình luận, báo cáo) như trên bảng tin.

### 1.10. Ai thấy gì

Người trong kết quả:

| Trường hợp | Có hiện không |
| --- | --- |
| Hồ sơ công khai | Có |
| Hồ sơ "chỉ người theo dõi" hoặc "riêng tư" | Có (tên, ảnh); bấm vào xem theo quyền hiện có của hồ sơ |
| Chính người đang tìm | Có |
| Một trong hai bên đã chặn bên kia | Không |
| Tài khoản bị khóa | Không |
| Tài khoản Admin | Không |

Bài viết trong kết quả:

| Trường hợp | Có hiện không |
| --- | --- |
| Bài công khai (kể cả của tài khoản Admin) | Có |
| Bài cho người theo dõi | Chỉ người đang theo dõi tác giả và chính tác giả |
| Bài riêng tư | Chỉ chính tác giả |
| Bài nháp, bị ẩn, đã xóa | Không |
| Một trong hai bên đã chặn bên kia | Không |
| Tác giả bị khóa | Không |
| Bài người tìm đã báo cáo | Không (người khác vẫn thấy cho tới khi Admin quyết định) |

Quy tắc bài đã báo cáo theo [bao-cao-vi-pham.md](../business/bao-cao-vi-pham.md), lọc ở server như bảng tin.

### 1.11. Trạng thái màn hình

| Tình huống | Hiển thị |
| --- | --- |
| Đang tải | Khung chờ; giữ kết quả cũ khi đang gõ tiếp |
| Không có kết quả | "Không tìm thấy kết quả cho *từ khóa*" |
| Mất mạng hoặc lỗi máy chủ | Thông báo lỗi và nút "Thử lại"; lịch sử vẫn xem được |
| Tìm quá nhiều lần liên tiếp | "Bạn thao tác quá nhanh, thử lại sau ít phút" |
| Kết quả vừa bị xóa hoặc chặn | Bấm vào thì báo không còn xem được |

### 1.12. Còn chờ xác nhận

| Việc | Đang tạm lấy |
| --- | --- |
| QA01 ghi Tìm PT không tìm bằng text: ô tìm chung có được ra PT theo tên không? (hỏi người giao việc) | Có |

## 2. Phương án triển khai

### 2.1. Tổng thể

| Lớp | Chọn |
| --- | --- |
| FE | Debounce 300 ms khi gợi ý, hủy request cũ, cache 30 giây bằng react-query |
| BE | Hai API riêng, phân trang cursor, không `COUNT`, rate limit theo tài khoản |
| Tìm bài | `LIKE` trước, sau đó kết hợp `FULLTEXT ngram` |
| Tìm người | `LIKE`; chỉ thêm `FULLTEXT` khi số người vượt khoảng 50 nghìn |
| Hạ tầng | Chỉ MySQL, chưa thêm Redis hay search engine |

### 2.2. API

Tên đường dẫn và tham số là đề xuất.

| API | Tham số | Trả về |
| --- | --- | --- |
| `GET /api/v1/mob/tim-kiem/nguoi` | `search`, `loai` (`pt`, `hoc_vien`), `cursor`, `page_size` | Danh sách người, `has_more`, `cursor` |
| `GET /api/v1/mob/tim-kiem/bai-viet` | `search`, `cursor`, `page_size` | Danh sách `BaiVietDto`, `has_more`, `cursor` |

- Gợi ý khi gõ dùng API người với `page_size=5`; khối người ở tab "Tất cả" dùng `page_size=3`.
- `page_size` mặc định 20, tối đa 50.
- Rate limit đề xuất 60 request mỗi phút mỗi tài khoản. Hiện `AddRateLimiter` chỉ áp theo IP cho nhóm xác thực.
- Response hiện dùng `{ data, meta }`; dạng cursor phải bổ sung vào [quy-uoc-response.md](../api/quy-uoc-response.md).

### 2.3. Backend

- Controller `TimKiemController` trong `Mob/Controllers`, BL ở `GymBase.BLBiz/BLTimKiem`, DL ở `DLTimKiem` (`DLBiz.Contract`, `DLBiz.MySql`).
- Điều kiện ở mục 1.10 nằm **trong truy vấn**, không lọc sau khi đã phân trang.
- Không dùng lại nguyên truy vấn của bảng tin: nó kèm `COUNT`, và không thấy lọc người bị chặn.
- Dựng `BaiVietDto` bằng phần đang có (`EnrichPostsAsync` của `BaiVietService`, hiện là `private`, cần tách ra để dùng chung).
- Con trỏ bài viết là cặp (`ngay_dang`, `Id`). Con trỏ người là (nhóm quan hệ, tên, `Id`).

### 2.4. Truy vấn bài viết kết hợp

Ở mức 100 nghìn bài, `LIKE` chậm với từ hiếm, còn `FULLTEXT` chậm với từ phổ biến. Kết hợp như sau:

1. `LIKE` trong **10 nghìn bài mới nhất** tính từ con trỏ.
2. Đủ `page_size + 1` dòng thì trả luôn.
3. Chưa đủ thì dùng `FULLTEXT` lấy phần còn thiếu trong các bài **cũ hơn** mốc ở bước 1.

Hai phần không chồng nhau và cùng sắp theo ngày nên nối lại vẫn đúng thứ tự. Cách này **chưa đo**, và con số 10 nghìn phải chỉnh theo số đo.

### 2.5. Database

| Thay đổi | Mục đích |
| --- | --- |
| `FULLTEXT` index `ngram` trên `bai_viet.noi_dung` (migration viết SQL tay) | Tìm từ hiếm |
| `innodb_ft_enable_stopword=0` trong cấu hình MySQL, đặt **trước** khi tạo index | Không mất kết quả như "Mai", "lai" |

Loại bài đã báo cáo dùng index sẵn có `bao_cao_vi_pham (nguoi_bao_cao_id, loai_doi_tuong, doi_tuong_id)`, không phải thêm.

Cần kiểm tra trên DB thật: collation, và bài `da_dang` nào đang để trống `ngay_dang`.

### 2.6. Mobile

- Màn `app/(protected)/tim-kiem.tsx`, code ở `features/tim-kiem`, giao diện theo NativeWind và token hiện có.
- Nối kính lúp **ở màn trang chủ**. `useHeaderActions` dùng chung với màn Tin nhắn, nên chỉ nối phía trang chủ.
- Dùng lại `post-card` của bảng tin cho kết quả bài viết.
- `useInfiniteQuery` cho danh sách; truyền `signal` để hủy request cũ.
- Lịch sử lưu theo khóa có mã tài khoản và xóa khi đăng xuất.
- Chặn hoặc bỏ chặn ai đó thì làm mới cache tìm kiếm.

### 2.7. Thứ tự làm

| Bước | Việc | Xong khi |
| --- | --- | --- |
| 1 | API tìm người | Test đủ các dòng ở bảng người, mục 1.10 |
| 2 | API tìm bài viết bằng `LIKE` | Test đủ các dòng ở bảng bài viết, mục 1.10 |
| 3 | Màn mobile | `pnpm mobile:check` qua, thử trên máy đủ luồng mục 1.2 |
| 4 | Sinh dữ liệu 100 nghìn bài, đo lại | Có số đo với từ hiếm, trung bình, phổ biến, có điều kiện quyền xem |
| 5 | Thêm `FULLTEXT` và truy vấn kết hợp | Mỗi truy vấn dưới 200 ms trên dữ liệu bước 4 |

Bước 1 đến 3 cho ra chức năng dùng được. Bước 4 và 5 phải xong trước khi số bài vượt khoảng 30 nghìn.

### 2.8. Rủi ro

- Số đo hiện có chưa tính điều kiện quyền xem và nhiều người tìm cùng lúc.
- `LIKE` và `FULLTEXT ngram` có thể khớp hơi khác nhau ở dấu câu, cần test cùng một bộ từ khóa trên cả hai.
- Lên trên 100 nghìn bài thì xem lại search engine riêng (Phụ lục C).

### 2.9. Kết quả triển khai (28/12/2026)

Đã làm cả năm bước. Khác với thiết kế ở trên:

- Bài trùng ngày đăng xếp theo `Id` **tăng dần**, để khớp index `(trang_thai, ngay_dang DESC)`.
- Người đã chặn nhau được lấy trước thành danh sách. Viết `NOT EXISTS ... OR ...` trong truy vấn thì MySQL sắp toàn bộ kết quả: từ phổ biến mất khoảng 1 đến 2 giây.
- Tài khoản bị khóa và Admin lấy qua `ITaiKhoanTrangThaiProvider`, vì nhóm Biz không đọc bảng của nhóm Auth.
- FULLTEXT chỉ dùng khi mọi từ trong từ khóa là chữ hoặc số và dài từ 2 ký tự; còn lại dùng `LIKE`.
- Migration `ThemChiMucTimKiemBaiViet` tự đặt `innodb_ft_enable_stopword=0` theo phiên; compose dev và production cũng đặt.

Đo trên MySQL 8.4 trong container tạm, 100 nghìn bài và 5 nghìn người sinh ngẫu nhiên, một người dùng, đủ điều kiện quyền xem, lấy 21 bài:

| Từ khóa | Trước khi có FULLTEXT | Sau |
| --- | --- | --- |
| Có trong đa số bài | 15 ms | 22 ms |
| Khoảng 3% bài | 13 ms | 20 ms |
| Cụm hai từ hay gặp | 17 ms | 24 ms |
| Chỉ 20 bài | 526 ms | 122 ms |
| Không bài nào | 522 ms | 294 ms |

Tìm người (5 nghìn hồ sơ) mất 10 đến 20 ms. Mục tiêu dưới 200 ms **chưa đạt** với từ không có trong bài nào. Chưa đo: nhiều người tìm cùng lúc, dữ liệu thật, hơn 5 nghìn người.

---

## Phụ lục A. Bối cảnh

### A.1. Các mạng xã hội làm thế nào

| Nền tảng | Trước khi gõ | Đang gõ | Kết quả |
| --- | --- | --- | --- |
| Facebook ([Meta](https://transparency.meta.com/features/explaining-ranking/fb-search/)) | Tìm kiếm gần đây, xóa được | Gợi ý người, trang, nhóm, từ khóa phổ biến | Tab bài viết, người, nhóm; lọc theo địa điểm, ngày |
| Instagram ([Meta](https://transparency.meta.com/features/explaining-ranking/ig-search/), [blog 2021](https://about.instagram.com/blog/announcements/break-down-how-instagram-search-works/)) | Tìm kiếm gần đây | Gợi ý tài khoản, từ khóa, hashtag | Lọc theo tài khoản, âm thanh, hashtag, địa điểm |
| X ([trang trợ giúp](https://help.x.com/en/using-x/x-search), chỉ xem qua trích đoạn) | | | Tab Nổi bật, Mới nhất, Người, Ảnh/video |

### A.2. Hiện trạng trong repo

- Bảng tin đã nhận `search` và lọc bằng `noi_dung.Contains(search)`, tức `LIKE '%từ%'`, kèm `COUNT`.
- Chỉ tìm được người trong danh sách bạn bè, đang theo dõi, người theo dõi; `KetNoiService` tải cả danh sách rồi lọc trong bộ nhớ.
- Xem hồ sơ đã chặn theo cả hai chiều (`HoSoService`).
- Mobile đã có hành động "Tìm kiếm" trên header nhưng chưa làm gì, và đã dùng `@tanstack/react-query`.
- Thư viện DB là `Microting.EntityFrameworkCore.MySql`.

### A.3. Chọn theo quy mô

"Người" là số hồ sơ, "bài" là số bài viết. Các mốc là ước lượng từ số đo ở Phụ lục E, mục tiêu mỗi truy vấn dưới 200 ms.

| Quy mô | FE | BE | DB |
| --- | --- | --- | --- |
| Dưới khoảng 30 nghìn bài và 50 nghìn người | Debounce, hủy request cũ, cache | Hai API riêng | `LIKE '%từ%'` như hiện nay |
| Khoảng 30 nghìn đến 100 nghìn bài | Như trên | Thêm rate limit, phân trang cursor | `FULLTEXT ngram`, kết hợp `LIKE` (C.4) |
| Trên khoảng 100 nghìn bài, hoặc cần xếp hạng, gõ sai vẫn ra | Như trên | Gọi search engine riêng | MySQL giữ dữ liệu gốc, engine giữ index |

Số dòng chỉ là một nửa câu chuyện. Nếu nhiều người tìm cùng lúc thì phải chuyển bậc sớm hơn, vì mỗi truy vấn quét bảng chiếm một nhân CPU của DB trong suốt thời gian chạy.

## Phụ lục B. Phương án phía FE

### B.1. Khi nào gọi API

| Cách | Ưu | Nhược | Nên dùng khi |
| --- | --- | --- | --- |
| Gọi mỗi lần gõ phím | Dễ làm, kết quả tức thì | Rất nhiều request thừa, kết quả cũ có thể đè kết quả mới | Không nên dùng |
| Debounce 250 đến 400 ms | Giảm mạnh số request | Chậm thêm đúng bằng thời gian chờ | Mọi quy mô (mặc định) |
| Throttle (tối đa 1 lần mỗi khoảng) | Có kết quả trong lúc đang gõ | Vẫn tốn request cho từ khóa dở dang | Cần cảm giác "sống", tải còn thấp |
| Chỉ gọi khi bấm Enter | Ít request nhất | Không có gợi ý | Tìm bài viết khi DB đã nặng |
| Lai: gợi ý người khi gõ, tìm bài khi Enter | Cân bằng trải nghiệm và tải | Hai luồng trạng thái | Từ vài chục nghìn bài trở lên |

### B.2. Giảm request thừa

| Cách | Ưu | Nhược | Nên dùng khi |
| --- | --- | --- | --- |
| Tối thiểu 2 ký tự | Bỏ truy vấn rộng và tốn nhất; `ngram` cũng cần 2 ký tự | Không tìm được tên 1 ký tự | Mọi quy mô |
| Hủy request cũ (`signal` của react-query) | Không hiện kết quả sai thứ tự | BE phải truyền `CancellationToken` xuống DB (repo đã làm) | Mọi quy mô |
| Cache theo từ khóa (`staleTime` 30 đến 60 giây) | Xóa chữ rồi gõ lại không gọi lại | Kết quả có thể cũ; vừa chặn ai đó thì phải xóa cache | Mọi quy mô |
| Lịch sử tìm kiếm lưu trên máy | Bấm lại không cần gõ | Phải có nút xóa | Mọi quy mô |
| Lọc tại chỗ trên danh sách đã tải (bạn bè) | Không tốn request | Chỉ đúng khi đã tải đủ danh sách | Mỗi người dưới vài trăm kết nối |
| Tải sẵn gợi ý (người hay tương tác) | Ô tìm kiếm mở ra đã có nội dung | Thêm một request lúc mở, cần luật gợi ý | Khi đã có dữ liệu tương tác |

### B.3. Bố cục và tải thêm

| Cách | Ưu | Nhược | Nên dùng khi |
| --- | --- | --- | --- |
| Một danh sách, mục "Người" trên, "Bài viết" dưới | Gọn, một màn | Mỗi mục chỉ xem được vài dòng | Ứng dụng nhỏ |
| Tab Tất cả / Người / Bài viết | Chỉ tải tab đang xem, phân trang riêng | Người dùng phải chuyển tab | Mặc định nên chọn |
| Hai ô hoặc hai màn riêng | Đơn giản nhất cho code | Trái yêu cầu một nút tìm chung | Không phù hợp đề bài |
| Cuộn vô hạn (`useInfiniteQuery` + `FlatList`) | Hợp mobile | Khó quay lại vị trí cũ | Mobile |
| Phân trang theo số trang | Dễ nhảy trang | Cần `COUNT`, tốn DB | Web quản trị |

## Phụ lục C. Phương án phía DB

### C.1. `LIKE`

| Cách | Ưu | Nhược | Nên dùng khi |
| --- | --- | --- | --- |
| `LIKE '%từ%'` | Không cần thêm gì, khớp giữa chuỗi, dữ liệu mới thấy ngay | Không dùng được B-tree; từ hiếm hoặc không có thì quét cả bảng | Dưới khoảng 30 nghìn bài, 50 nghìn người |
| `LIKE 'từ%'` + B-tree | Rất nhanh (đo dưới 1 ms ở 1 triệu người) | Chỉ khớp đầu chuỗi: gõ "Huy" không ra "Ngô Ngọc Huy" | Tìm theo `ten_nguoi_dung` ở mọi quy mô |
| Tách tên thành bảng từ, mỗi từ một dòng có index | Tìm theo đầu của bất kỳ từ nào, dùng B-tree | Thêm bảng phải đồng bộ; không khớp giữa từ | Nhiều người dùng, không muốn dùng `FULLTEXT` |

`ho_so_nguoi_dung` hiện chỉ có index trên `ten_nguoi_dung`, chưa có trên `ten_hien_thi`.

### C.2. `FULLTEXT`

| Cách | Ưu | Nhược | Nên dùng khi |
| --- | --- | --- | --- |
| Parser mặc định (tách theo khoảng trắng) | Index nhỏ hơn `ngram` | Mặc định bỏ từ dưới 3 ký tự, mất "cơ", "mỡ", "PT" trừ khi đổi cấu hình server | Nội dung chủ yếu tiếng Anh |
| Parser `ngram` (cắt cụm 2 ký tự) | Khớp được giữa từ, hợp tiếng Việt, từ hiếm rất nhanh (dưới 1 ms) | Index lớn, tạo lâu; từ phổ biến kèm sắp theo ngày thì chậm | Trên khoảng 30 nghìn bài |

Ba điều phải nhớ khi dùng `ngram`:
- **Tắt stopword** (`innodb_ft_enable_stopword=0`) trước khi tạo index. Để mặc định thì tìm "Mai" hoặc "lai" ra 0 kết quả (đã thử). Nên đặt trong cấu hình server để lần dựng lại index sau vẫn đúng.
- Migration EF Core cần viết SQL tay cho `WITH PARSER ngram`.
- Từ khóa 1 ký tự không ra kết quả.

### C.3. Tiếng Việt có dấu

Collation mặc định của MySQL 8.4 là `utf8mb4_0900_ai_ci`. Đã thử: `tap = tập`, `d = đ`, `uu = ưu`. Vậy gõ không dấu vẫn ra chữ có dấu khi so sánh và `LIKE`.

| Cách | Ưu | Nhược | Nên dùng khi |
| --- | --- | --- | --- |
| Dựa vào collation `ai_ci` | Không phải làm gì | Không phân biệt được khi người dùng cố ý gõ dấu ("bò" ra cả "bơ", "bó") | Mặc định |
| Cột phụ đã bỏ dấu | Kiểm soát được cách so khớp, đẩy được sang engine khác | Thêm cột, phải đồng bộ | Khi cần xếp kết quả đúng dấu lên trước |

Cần kiểm tra collation thật của DB đang chạy và thử riêng với `FULLTEXT`.

### C.4. Cách tăng tốc khác

| Cách | Ưu | Nhược | Nên dùng khi |
| --- | --- | --- | --- |
| Lai: `LIKE` trên bài mới nhất (ví dụ 10 nghìn bài), thiếu mới gọi `FULLTEXT` | Tránh được điểm yếu của cả hai | Code phức tạp hơn, **chưa đo** | 30 nghìn đến vài trăm nghìn bài |
| Chỉ tìm trong N tháng gần đây | Chặn được khối lượng quét | Không ra bài cũ | Sản phẩm chấp nhận giới hạn này |
| Bảng hashtag riêng | Tìm chủ đề rất nhanh | Chỉ tìm được hashtag | Người dùng hay gắn thẻ |
| Tự làm bảng chỉ mục đảo | Toàn quyền xếp hạng | Tốn công, dễ sai | Hiếm khi đáng làm |
| Read replica cho tìm kiếm | Tìm kiếm không làm chậm ghi | Không làm một truy vấn nhanh hơn; dữ liệu trễ | Tải đọc cao |
| Partition theo thời gian | Cắt bớt vùng quét | InnoDB không hỗ trợ `FULLTEXT` trên bảng partition | Không hợp nếu đã dùng `FULLTEXT` |

### C.5. Search engine riêng

| Cách | Ưu | Nhược | Nên dùng khi |
| --- | --- | --- | --- |
| Meilisearch hoặc Typesense | Nhẹ, chịu gõ sai, tìm khi đang gõ tốt | Thêm một dịch vụ, phải đồng bộ | Trên khoảng 100 nghìn bài, cần trải nghiệm tốt |
| OpenSearch / Elasticsearch | Mạnh nhất, tùy biến tách từ và xếp hạng, mở rộng nhiều node | Tốn RAM và công vận hành | Hàng triệu bài, có người vận hành |
| Dịch vụ thuê (Algolia) | Không phải vận hành | Trả tiền theo lượng dùng, dữ liệu gửi ra ngoài (cần sửa chính sách quyền riêng tư) | Cần nhanh, chấp nhận chi phí |
| Tìm theo ngữ nghĩa (vector) | Hiểu ý, không cần trùng chữ | Cần sinh embedding và kho vector | Chưa cần cho bài toán này |

## Phụ lục D. Phương án phía BE

### D.1. Hình dạng API

| Cách | Ưu | Nhược | Nên dùng khi |
| --- | --- | --- | --- |
| Hai API (`/tim-kiem/nguoi`, `/tim-kiem/bai-viet`) | Phân trang, cache, giới hạn riêng; một bên chậm không kéo bên kia | Tab "Tất cả" tốn 2 request | Mặc định nên chọn |
| Một API trả cả hai nhóm | App gọi 1 lần | Chờ bên chậm nhất; phân trang rối | Mạng yếu, chỉ cho màn "Tất cả" |
| Một truy vấn `UNION` trộn người và bài | Một danh sách trộn | Khó xếp hạng, khác cột, khác quyền | Không nên |
| Thêm `search` vào API sẵn có (feed) | Ít code nhất | Dính logic tab, `COUNT` và quyền của feed | Bản thử đầu tiên |

Đường dẫn trên chỉ là ví dụ, đặt tên theo quy ước của `apps/api`.

### D.2. Phân trang

| Cách | Ưu | Nhược | Nên dùng khi |
| --- | --- | --- | --- |
| Offset + `COUNT` (`PagingResult` hiện có) | Dùng lại được base | `COUNT` phải đếm hết: 6 giây ở 1 triệu bài | Dưới khoảng 30 nghìn bài |
| Lấy `page_size + 1`, trả `has_more` | Bỏ được `COUNT` | Không có tổng số | Mobile, mọi quy mô |
| Cursor (`ngay_dang`, `id`) | Trang sâu vẫn nhanh, không lặp bài khi có bài mới | Không nhảy trang được | Trên vài chục nghìn bài |

### D.3. Giảm tải

| Cách | Ưu | Nhược | Nên dùng khi |
| --- | --- | --- | --- |
| Giới hạn `page_size`, độ dài từ khóa | Rẻ, chặn lạm dụng | Không đáng kể | Mọi quy mô |
| Rate limit theo người dùng | Một máy không làm nghẽn DB | Phải chọn ngưỡng | Mọi quy mô |
| Đặt timeout cho truy vấn tìm | Truy vấn xấu tự dừng | Người dùng gặp lỗi thay vì chờ | Từ khi quét bảng quá 1 giây |
| `IMemoryCache` cho từ khóa phổ biến | Không thêm hạ tầng | Mỗi instance một cache; khóa cache phải gồm người xem vì quyền khác nhau nên tỷ lệ trúng thấp | Chỉ cache phần công khai |
| Redis | Chung cho nhiều instance | Thêm dịch vụ | Chạy từ 2 instance, tải lặp cao |

### D.4. Đồng bộ sang search engine (nếu dùng)

| Cách | Ưu | Nhược | Nên dùng khi |
| --- | --- | --- | --- |
| Ghi thẳng sau khi lưu DB | Đơn giản | Engine lỗi thì lệch dữ liệu | Thử nghiệm |
| Outbox + tiến trình nền | Không mất thay đổi, tự thử lại | Thêm bảng và worker | Mặc định khi chạy thật |
| CDC đọc binlog | Không sửa code nghiệp vụ | Vận hành phức tạp | Hệ thống lớn |

Cách nào cũng phải đồng bộ cả việc xóa bài, ẩn bài, khóa tài khoản và đổi chế độ hiển thị.

### D.5. Quyền xem và riêng tư (bắt buộc ở mọi quy mô)

- Bài viết: chỉ bài `da_dang`, đúng `che_do_hien_thi`.
- Người: xét `che_do_hien_thi` của hồ sơ, loại tài khoản bị khóa.
- Loại cả hai chiều chặn nhau, cho người lẫn bài viết.
- Chỉ trả trường công khai. Không dùng lại tìm kiếm của `TaiKhoanRepository` vì nó khớp cả email và số điện thoại.

## Phụ lục E. Số đo

Đo ngày 27/12/2026 trên MySQL 8.4.13 trong container tạm, buffer pool 1 GB, dữ liệu sinh ngẫu nhiên, một người dùng, một lần chạy. Mỗi bài khoảng 30 từ. Máy chủ thật và dữ liệu thật sẽ khác, nên coi là độ lớn tương đối.

"Từ phổ biến" có trong đa số bài. "Từ hiếm" chỉ có trong 20 bài. Lấy 20 kết quả, bài viết sắp theo ngày mới nhất.

| Số bài | `LIKE` phổ biến | `LIKE` hiếm | `FULLTEXT` phổ biến | `FULLTEXT` hiếm | `COUNT` với `LIKE` |
| --- | --- | --- | --- | --- | --- |
| 10 nghìn | 1 ms | 45 ms | 53 ms | dưới 1 ms | 44 đến 67 ms |
| 100 nghìn | dưới 1 ms | 442 ms | 526 ms | dưới 1 ms | 0,5 đến 0,7 giây |
| 1 triệu | 1 ms | 4,4 giây | 5,5 giây | dưới 1 ms | 4,6 đến 6,2 giây |

Tạo index `ngram` mất 2 giây, 13 giây và 160 giây cho ba mức trên.

| Số người | Tên chứa từ hiếm (`LIKE`) | Từ không có (`LIKE`) | Từ hiếm (`FULLTEXT`) | Đầu tên (B-tree) |
| --- | --- | --- | --- | --- |
| 10 nghìn | 28 ms | 27 ms | dưới 1 ms | 1 ms |
| 100 nghìn | 265 ms | 279 ms | dưới 1 ms | dưới 1 ms |
| 1 triệu | 2,9 giây | 2,8 giây | dưới 1 ms | dưới 1 ms |

Chưa đo: từ có tần suất trung bình, cụm nhiều từ, nhiều người tìm cùng lúc, sắp theo độ liên quan, điều kiện quyền xem.
