---
status: accepted
---

# Gọi thoại, video qua LiveKit tự vận hành, kể cả cuộc gọi 1-1

Ngày 08/12/2026. Mọi cuộc gọi đi qua SFU LiveKit chạy trên VPS của dự án (có sẵn TURN), vì gọi nhóm nằm trong phạm vi thiết kế
và dùng một đường chung cho 1-1 lẫn nhóm. API giữ trạng thái cuộc gọi và cấp token phòng.

## Considered Options

- WebRTC P2P kèm coturn: server nhẹ cho 1-1, nhưng gọi nhóm gần như phải làm lại. Loại.
- Dịch vụ gọi trả phí: không dùng.

## Consequences

Server chịu toàn bộ băng thông media và phải mở thêm cổng UDP. Bắt đầu chung VPS với API, tách máy khi nghẽn.
