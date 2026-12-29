# Đề xuất bảng tin: phản hồi người dùng, telemetry và học máy

> **Ngày viết:** 28/12/2026 · **Trạng thái:** ý tưởng · **Cập nhật:** 28/12/2026

## 1. Mục tiêu

Tab "Dành cho bạn" hiện bài người xem có khả năng quan tâm trước, và hai nút "Quan tâm", "Không quan tâm" có tác dụng thật.

Thứ tự làm: **phản hồi → telemetry → xếp hạng bằng công thức → học máy**. Mỗi giai đoạn cần dữ liệu của giai đoạn trước. Học máy làm cuối vì hiện chưa có dữ liệu để học và chưa có mốc để so.

## 2. Hiện trạng

| Phần | Đang làm gì |
| --- | --- |
| "Dành cho bạn" | Mọi bài được xem, mới nhất trước (`BaiVietRepository.DLGetFeedAsync`); không gồm bài của người đã chặn nhau |
| "Quan tâm" | Chỉ hiện thông báo (`TODO(QUAN_TAM_BAI_VIET)`) |
| "Không quan tâm" | Ẩn trên máy, tải lại là hiện |
| Tín hiệu đã lưu ở server | Thích, bình luận, theo dõi, kết bạn, chặn, báo cáo |
| Tín hiệu chưa có ở server | Lượt hiển thị, mở bài, thời gian xem, lưu bài (đang lưu trên máy), sao chép liên kết |
| Chủ đề bài viết | `chu_de` được gộp vào nội dung, chưa có cột riêng |
| Tốc độ | Tải theo con trỏ. Với 100 nghìn bài trên máy dev: trang đầu 24 đến 52 ms; tab `trending` (app chưa dùng) khoảng 700 ms |

## 3. Giai đoạn 1: phản hồi có tác dụng

- Bảng `phan_hoi_bai_viet` (`tai_khoan_id`, `bai_viet_id`, `loai`: `quan_tam` | `khong_quan_tam`, `ngay_tao`), mỗi người một dòng cho mỗi bài.
- API đặt và bỏ phản hồi.
- "Không quan tâm": bảng tin lọc bài đó ở server, có "Hoàn tác" ngay sau khi bấm. Tìm kiếm và hồ sơ tác giả vẫn hiện, vì người dùng chủ động tìm.
- "Quan tâm": lưu lại để dùng ở giai đoạn 3. Đổi câu thông báo thành "Đã ghi nhận", vì giai đoạn này chưa làm bảng tin khác đi.

**Xong khi:** tải lại app và đăng nhập máy khác, bài "Không quan tâm" vẫn không hiện trong bảng tin.

## 4. Giai đoạn 2: telemetry

Tự thu, lưu trong hệ thống của GymBase. Chính sách quyền riêng tư đang cam kết không dùng SDK phân tích của bên thứ ba.

| Sự kiện | Ghi khi |
| --- | --- |
| `hien_thi` | Ít nhất nửa thẻ bài nằm trên màn hình từ 1 giây |
| `mo_bai` | Mở chi tiết, ảnh hoặc video |
| `thoi_gian_xem` | Rời màn chi tiết hoặc video, kèm số giây |
| `luu`, `sao_chep_lien_ket` | Bấm nút tương ứng |

Thích, bình luận, theo dõi và phản hồi đã có bảng riêng nên không ghi lại.

- App gom sự kiện, gửi theo lô (tối đa 50, mỗi 30 giây hoặc khi xuống nền). Gửi lỗi thì bỏ, không chặn thao tác.
- Bảng `su_kien_bai_viet`; mỗi sự kiện có id do app sinh để gửi lại không ghi trùng; thời điểm lấy theo server.
- Dung lượng ước tính: 1.000 người, mỗi người 200 lượt hiển thị một ngày là 200 nghìn dòng một ngày. Giữ sự kiện thô 90 ngày, sau đó chỉ giữ số đã gộp theo ngày. Worker dọn làm như `SystemLogCleanupService`.
- Xóa tài khoản thì xóa sự kiện và phản hồi của tài khoản đó.
- Trang quản trị hoặc câu SQL cho số mốc: tỷ lệ tương tác trên lượt hiển thị, tỷ lệ "Không quan tâm", số bài xem mỗi phiên.

**Xong khi:** có số mốc của ít nhất hai tuần dùng thật.

## 5. Giai đoạn 3: xếp hạng bằng công thức

1. **Lấy ứng viên:** khoảng 500 bài trong 14 ngày gần nhất, từ người đang theo dõi và bạn bè, bài nhiều tương tác, bài cùng tác giả đã "Quan tâm".
2. **Loại:** không được xem, đã báo cáo, "Không quan tâm", đã hiển thị nhiều lần mà không tương tác.
3. **Chấm điểm:** độ mới, quan hệ với tác giả, mức tương tác của bài, mức hợp chủ đề và tác giả. Giảm điểm khi một tác giả xuất hiện liên tiếp.
4. **Phân trang:** giữ thứ tự đã tính cho một phiên lướt và tải theo con trỏ, để bài không lặp hay bị sót. Hết ứng viên thì xếp theo thời gian.

Không bắt buộc thêm cột chủ đề cho `bai_viet`. Bật bằng cấu hình và chia người dùng làm hai nhóm (công thức và thời gian) để so.

**Xong khi:** nhóm công thức hơn nhóm thời gian ở các số mốc, và trang bảng tin trả về dưới 300 ms với 100 nghìn bài.

### 5.1. Độ hợp chủ đề bằng model có sẵn

Model embedding đổi nội dung mỗi bài thành một dãy số; hai bài cùng nội dung thì có dãy số gần nhau. Dùng được ngay khi chưa có dữ liệu người dùng và không cần gắn chủ đề bằng tay.

- **Ứng viên:** [`intfloat/multilingual-e5-small`](https://huggingface.co/intfloat/multilingual-e5-small) (giấy phép MIT, có sẵn file ONNX). Lấy từ kho gốc: bản sao ở nơi khác có thể mang giấy phép khác.
- **Chạy trên server của GymBase** bằng ONNX Runtime, không gửi bài viết ra dịch vụ ngoài.
- Worker tính dãy số khi bài được đăng hoặc sửa, lưu vào bảng riêng `bai_viet_embedding`; bài cũ tính bù theo lô. Xóa bài thì xóa dãy số.
- Sở thích của người xem là trung bình dãy số của các bài đã "Quan tâm" hoặc thích gần đây; bài "Không quan tâm" làm giảm điểm bài giống nó.
- MySQL 8.4 không tìm được vector gần nhất, nên chỉ so trong tập ứng viên đã lấy, không quét toàn bảng.
- **Thử trước khi chốt:** lấy bài thật (tiếng Việt trộn tiếng Anh, viết tắt, không dấu), xem các bài được coi là giống có đúng không; đo bộ nhớ và thời gian tính trên server.

Model này không thay mô hình xếp hạng ở giai đoạn 4: nó chỉ hiểu nội dung, không biết người dùng nào thích gì.

## 6. Giai đoạn 4: học máy

Chỉ bắt đầu khi có đủ dữ liệu. Ngưỡng đề xuất, cần xem lại khi có số thật: 1.000 người hoạt động mỗi tuần và vài nghìn lượt tương tác tích cực mỗi tuần.

- Chỉ thay bước **chấm điểm** ở giai đoạn 3; lấy ứng viên và loại bài giữ nguyên.
- Mô hình đầu tiên: cây quyết định tăng cường (LightGBM), dự đoán khả năng tương tác. Đầu vào là các đại lượng của công thức cộng lịch sử gộp của người xem và tác giả.
- Huấn luyện ngoài API, theo lịch; API chạy mô hình bằng ONNX Runtime. Mô hình lỗi hoặc thiếu thì quay về công thức.
- Chỉ dùng khi thắng công thức trong phép so hai nhóm.

## 7. Quyền riêng tư

Phải xong **trước khi** bật telemetry:

- Cập nhật trang chính sách quyền riêng tư (cả hai bản ngôn ngữ): dữ liệu hành vi được thu, mục đích cá nhân hóa, thời hạn giữ, cách tắt.
- Có công tắc "Cá nhân hóa bảng tin" trong cài đặt. Tắt thì không thu sự kiện và xếp theo thời gian.
- Không dùng dữ liệu sức khỏe và thể hình (cân nặng, ảnh bữa ăn, lộ trình) làm đầu vào xếp hạng.
- Cập nhật khai báo "Data safety" trên Google Play.
- Kiểm tra lại với quy định bảo vệ dữ liệu cá nhân đang có hiệu lực tại Việt Nam.

## 8. Cần chốt

| Câu hỏi | Đề xuất |
| --- | --- |
| Cá nhân hóa bật sẵn hay để người dùng tự bật? | Tùy kết quả kiểm tra pháp lý ở mục 7 |
| Giữ tab xem theo thời gian không? | Công tắc ở mục 7 là đủ, chưa thêm tab |
| Bài cũ hơn 14 ngày có được đề xuất không? | Chưa; chỉnh khi có số thật |
