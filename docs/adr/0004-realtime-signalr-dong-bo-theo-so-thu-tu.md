---
status: accepted
---

# Realtime chat: ghi qua REST, SignalR chỉ đẩy, đồng bộ theo số thứ tự

Ngày 08/12/2026. Gửi tin vẫn qua REST (giữ validate và chống gửi trùng đang có), SignalR chỉ đẩy sự kiện từ server xuống.
Sự kiện được phép rớt: mỗi hội thoại có bộ đếm tăng dần, tin mới và tin bị thu hồi đều nhận số mới, app kết nối lại thì xin
mọi thay đổi sau số đã có. Thiết kế chi tiết: [nhan-tin-goi-dien.md](../architecture/nhan-tin-goi-dien.md).

## Considered Options

- Gửi tin qua hub: thêm một đường ghi thứ hai phải giữ cùng quy tắc. Loại.
- Tải bù theo `ngay_gui`: dễ sót khi trùng hoặc lệch thời điểm, và không biết tin cũ bị thu hồi. Loại.
- WebSocket thuần: phải tự làm kết nối lại, định tuyến theo tài khoản; SignalR có sẵn trong ASP.NET Core. Loại.

## Consequences

Ghi tin phải khóa dòng hội thoại để cấp số. Chạy nhiều instance API thì cần backplane.
