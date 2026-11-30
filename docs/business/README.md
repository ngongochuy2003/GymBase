# Phạm vi nghiệp vụ

> **Cập nhật 27/11/2026:** bỏ buổi PT và gói buổi (không dùng, dự định xóa khỏi database). Những dòng nhắc tới chúng bên dưới không còn áp
> dụng, xem [adr.md lộ trình](lo-trinh/adr.md) N48.

V1 tập trung quan hệ PT–học viên, lịch/kết quả tập, buổi PT và gói buổi.
Các tài liệu bổ sung nêu học viên có thể có nhiều PT; PT xác nhận buổi tính phí;
học viên có thể khiếu nại; tự tập không trừ gói PT; nhật ký sửa đổi cần lịch sử.

Đây là đầu vào để nhóm xác nhận contract, schema và tests khi triển khai nghiệp vụ,
chưa phải logic đã được xây dựng. Backend kiểm quyền và cập nhật số dư buổi;
client chỉ trình bày và gửi yêu cầu.

Khi thêm module, tạo tài liệu riêng về actors, use cases, trạng thái, quyền,
quy tắc chuyển trạng thái và các trường hợp lỗi trước khi triển khai schema.
V2/V3 mở rộng gym, cộng đồng, trao đổi và thương mại theo roadmap.
