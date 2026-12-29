# Chức năng tôi đã làm

> **Ngày viết:** 28/12/2026 · **Trạng thái:** đã triển khai · **Đối chiếu code:** 82d2541

Tổng hợp từ commit của `quantv654@gmail.com` trên mọi nhánh, từ 08/11/2026 đến 28/12/2026 (khoảng 570 commit, không tính merge). Ngày trong ngoặc là ngày commit.

Danh sách dựa trên mô tả commit, chưa kiểm lại từng chức năng trên app. Chức năng của người khác trong nhóm không nằm ở đây.

## 1. Nền tảng backend (08/11 đến 17/11)

- Khung solution, CRUD dùng chung, phân trang, lọc, sắp xếp.
- Lỗi nghiệp vụ trả ProblemDetails, app đọc được.
- Nối MySQL bằng EF Core, migration.
- Xác thực JWT, phân quyền theo hồ sơ, kiểm tra dữ liệu bằng FluentValidation.
- Log bằng Serilog và nhật ký thao tác (`system_log`).
- Kiểm tra phiên để đăng xuất, khóa tài khoản có hiệu lực ngay.

## 2. Tài khoản và đăng nhập

- Đăng ký, đăng nhập bằng email, giữ phiên trên máy (13/11).
- Đăng nhập với Google trên Android (13/11).
- Onboarding lần đầu đăng nhập (15/11).
- Đổi mật khẩu (27/12).
- Danh sách tài khoản đã chặn (27/12).
- Dòng đồng ý điều khoản, lưu ngày đồng ý, trang pháp lý tạm (27/12 đến 28/12).

## 3. Hồ sơ

- Chọn vai trò, nhập thông tin cá nhân theo vai trò (16/11 đến 17/11).
- Ảnh đại diện, chọn khu vực hai cấp (26/11).
- Hồ sơ PT và chứng chỉ PT dạng PDF (21/11, 30/11).
- Danh mục dùng cho hồ sơ và khu vực (15/11, 26/11).
- Gửi kèm link khi chia sẻ hồ sơ (28/12).

## 4. Tải tệp, ảnh và video

- Tải hai bước lên MinIO/S3, có tiến độ, hủy, thử lại (24/11).
- Thu nhỏ ảnh và nén video trước khi tải, chặn tệp quá lớn (24/11, 17/12).
- Bỏ EXIF, xoay đúng chiều, ảnh mờ chờ tải, ảnh xem trước nhỏ (24/11, 17/12).
- Job dọn tệp mồ côi (24/11).
- Bài viết gắn tệp, xem ảnh qua URL ký (24/11).

## 5. Lộ trình (PT và học viên)

**Tạo và quản lý (PT)**
- Tạo lộ trình đơn và nhóm, chọn học viên từ bạn bè, đặt bữa ăn và buổi tập (22/11, 30/11).
- Lưu nháp, sao chép từ lộ trình đã có, ảnh bìa (30/11, 06/12).
- Sửa kế hoạch (áp dụng từ ngày mai), đóng lộ trình, tự hoàn thành khi hết hạn (02/12).
- Chi tiết lộ trình học viên, hoạt động gần đây (22/11, 02/12).
- Cân nặng mục tiêu, mỗi người một lộ trình đang chạy (07/12).

**Học viên**
- Lời mời tham gia: nhận hoặc từ chối (25/11, 30/11).
- Nhiệm vụ hôm nay, check-in bữa ăn và buổi tập (22/11, 01/12).
- Ghi cân nặng và ảnh cơ thể, chọn ai xem được ảnh (01/12, 02/12).
- Tiến độ, lịch sử check-in (01/12).

**Đánh giá**
- Hàng chờ duyệt, PT đánh giá, duyệt nhanh, duyệt nhiều (24/11, 01/12).
- Nút "Nhắn tin" mở chat từ các màn lộ trình (28/12).

## 6. Lịch tập của PT (20/12 đến 26/12)

- Xem theo tháng, theo tuần hoặc 3 ngày, lướt ngang để chuyển.
- Chi tiết buổi tập kèm bài tập.
- Xóa buổi, dời buổi (đổi được thời lượng), kéo thả, hoàn tác, rung khi kéo.

## 7. Tin nhắn

- Chat 1-1 realtime qua SignalR, tự nối lại, tải bù tin (09/12).
- Thu hồi, đã xem, số chưa đọc, tắt chuông, giới hạn tốc độ gửi (09/12).
- Nhóm chat theo lộ trình nhóm (09/12).
- Gửi ảnh, video, ghi âm và thả cảm xúc (11/12).
- Màn thông tin cuộc trò chuyện, xem lại ảnh và video (14/12, 17/12).
- Tải thêm hội thoại cũ (28/12).

## 8. Gọi thoại và video (09/12 đến 10/12)

- Gọi 1-1 và gọi nhóm bằng LiveKit.
- Chuông cuộc gọi đến, cuộc gọi nhỡ, dòng cuộc gọi trong khung chat.
- Xử lý mất kết nối, chặn, nhóm đủ người.
- Chưa thử đầy đủ trên máy thật.

## 9. Thông báo và nhắc giờ

- Hộp thư thông báo, chuông ở đầu màn, đăng ký thiết bị (24/11).
- Gửi push qua FCM (24/11).
- Nhắc ăn, tập, cân nặng, chụp ảnh đặt trên máy (24/11, 02/12, 07/12).
- Bấm thông báo mở đúng màn, kể cả khi app đã tắt (02/12, 03/12).
- Cài đặt bật, tắt từng loại (28/12).

## 10. Menu và cài đặt

- Màn Menu ở tab Cá nhân và các màn cài đặt (27/12).
- Chế độ sáng, tối và chuẩn màu giao diện.

## 11. Báo cáo vi phạm và tìm kiếm (28/12)

- Báo cáo bài viết, bình luận, người dùng theo lý do hai cấp.
- Ẩn nội dung đã báo cáo với người báo cáo.
- Web quản trị hiện bản chụp nội dung, ngữ cảnh và biện pháp xử lý.
- Tìm người và bài viết.

## 12. Bảng tin và bài đã lưu (28/12)

- Lưu, bỏ lưu bài viết trên server và màn "Đã lưu" ở tab Cá nhân.
- Bảng tin tải theo con trỏ, tải sớm trước khi cuộn tới cuối.
- Không hiện bài giữa hai người đã chặn nhau.

## 13. Triển khai và dữ liệu mẫu

- Docker cho môi trường dev (MySQL, API, MinIO, LiveKit) (17/11, 10/12).
- Production một VPS: nginx, chứng chỉ, sao lưu, rollback (17/11).
- Workflow chạy test backend (12/11).
- Seed người dùng, bài viết, lộ trình, tin nhắn (30/11 đến 17/12).

## Còn dở

- Lộ trình: menu `...` trên thẻ chưa có thiết kế nên đã bỏ nút; vài màn đang tự dựng (`TODO(ROUTE)`).
- Gọi và thông báo đẩy: chờ thử trên máy thật, cấu hình lại Firebase ([issue 105](https://github.com/ngongochuy2003/GymBase/issues/105)).
- iOS: chưa làm đăng nhập Google và đổ chuông khi tắt app.
