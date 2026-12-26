---
status: accepted
---

# Push tin nhắn hiện nội dung, và tin nhắn không vào hộp thư thông báo

Ngày 08/12/2026. Ngoại lệ của [ADR-2](0002-thong-bao-day-bang-fcm-truc-tiep-outbox.md): push tin nhắn kèm tên người gửi và nội dung
(trái quyết định 7, payload trung tính), để người dùng đọc được ngay như các app nhắn tin khác. Tin nhắn không tạo dòng hiện trong
hộp thư thông báo (trái quyết định 1 và 17 về hộp thư); nguồn sự thật là `tin_nhan`. Vẫn gửi qua hàng đợi để không mất khi API khởi động lại.

## Consequences

Nội dung tin, có thể gồm dữ liệu sức khỏe, đi qua máy chủ Google và hiện trên màn hình khóa. Push đã tới máy thì thu hồi tin không
chắc gỡ được. Ngoại lệ chỉ áp cho tin nhắn; các loại thông báo khác giữ ADR-2.
