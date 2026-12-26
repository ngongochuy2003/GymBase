# Applications

- `mobile/`: Expo + React Native + TypeScript, Expo Router; V1.
- `api/`: ASP.NET Core 10, modular monolith theo BL / DL (một host `GymBase.API`), MySQL 8.4; V1.
- `web/`: React SPA (Vite); `web/admin` là trang quản trị, `web/shared` là phần dùng chung, `web/user` chưa tạo. Xem [web/README.md](web/README.md).

Cả ba ứng dụng đều đã chạy được.
Phát triển từng ứng dụng trực tiếp tại đường dẫn tương ứng; không tạo thêm
`GymBase/`, `gymbase-mobile/` hoặc repository Git lồng bên trong.
