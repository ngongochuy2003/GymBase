# GymBase

Nền tảng kết nối phòng gym, PT và học viên; hỗ trợ trao đổi, quản lý tập luyện
và theo dõi tiến trình. V1 ưu tiên PT/học viên; phòng gym, web và các tích hợp
thương mại mở rộng theo roadmap.

**Trạng thái:** Backend ASP.NET Core 10 và MySQL đã có các luồng xác thực, feed bài viết, tương tác và upload tệp. Mobile Expo đã kết nối đăng nhập, bảng tin, lượt thích và đăng bài vào API. Web quản trị (React SPA, Vite) đã có base tại `apps/web`, xem [hướng dẫn Web](docs/onboarding/web-base.md); đăng ký công khai và các tab lộ trình/tin nhắn chưa triển khai. Xem [hướng dẫn Mobile](apps/mobile/README.md) và [hướng dẫn API](docs/api/cach-chay-api.md).

## Cấu trúc hiện có

Tất cả thư mục dưới đây nằm cùng cấp với `GymBase.docx`, ngay tại root Git:

```text
GymBase/
├── apps/
│   ├── mobile/                 # Expo / React Native chạy được, feature-first
│   ├── api/                    # Backend ASP.NET Core 10, một host GymBase.API
│   └── web/                    # React SPA (Vite): admin/ trang quản trị, shared/ phần dùng chung
├── packages/                  # Quy ước packages TypeScript dùng chung
├── database/
│   ├── diagrams/
│   ├── scripts/
│   └── seeds/
├── infrastructure/docker/     # Hướng dẫn cấu hình Docker ở DB-01
├── deploy/development/        # Kế hoạch chạy local
├── docs/
│   ├── architecture/
│   ├── business/
│   ├── api/
│   └── onboarding/
├── scripts/                   # Kiểm tra khung repo không cần dependencies
├── .github/
│   ├── workflows/             # CI mobile, backend và web
│   └── CODEOWNERS             # Mẫu comment, chưa gán reviewer
├── .editorconfig
├── .gitattributes
├── .gitignore
├── .env.example
├── package.json
├── pnpm-workspace.yaml
├── GymBase.docx               # Tài liệu monorepo gốc, giữ nguyên
└── Tài liệu dự án/             # Các tài liệu gốc bổ sung, giữ nguyên
```

Các thư mục có README để được lưu trong Git và giải thích trách nhiệm.
`apps/web/user`, các package con, solution .NET, monitoring và môi trường
staging/production chỉ được tạo khi triển khai task tương ứng theo tài liệu.

## Kiểm tra sau khi clone

Chạy từ root bằng Node.js (script không cần cài dependencies):

```sh
node scripts/check-repo.mjs
```

Chạy Mobile từ root (Node 24.13.0, pnpm 10.34.9; cần API và MySQL local):

```sh
npx --yes pnpm@10.34.9 install --frozen-lockfile
npx --yes pnpm@10.34.9 mobile

pnpm.cmd --filter @gymbase/mobile exec expo start --go -c

```

Chạy MINIO từ root = PowerShell (Node 24.13.0, pnpm 10.34.9; cần API và MySQL local):

```sh
docker compose -f infrastructure/docker/docker-compose.minio.yml up -d
```

```sh
docker run -d `
  --name gymbase-minio `
  -p 9000:9000 `
  -p 9001:9001 `
  -e "MINIO_ROOT_USER=minioadmin" `
  -e "MINIO_ROOT_PASSWORD=minioadmin" `
  -v minio_data:/data `
  minio/minio server /data --console-address ":9001"
```

Chạy web quản trị từ root (Node 24.13.0, pnpm 10.34.9; cần API local), chi tiết ở [hướng dẫn chạy web](docs/onboarding/chay-web.md):

```sh
pnpm install --frozen-lockfile --filter "@gymbase/web-*"
cp apps/web/admin/.env.example apps/web/admin/.env
pnpm web:admin        # http://localhost:5173
```

Với Mobile: trước tiên cấu hình và chạy API/MySQL theo [hướng dẫn API](docs/api/cach-chay-api.md),
rồi cấu hình `apps/mobile/.env` theo `apps/mobile/.env.example`. Mở Expo Go tương thích
SDK 58 và quét QR; hoặc dùng `mobile:android` khi emulator đã chạy. `mobile:web` mở
React Native Web, không phải web quản trị ở `apps/web`.
Chạy `npx --yes pnpm@10.34.9 mobile:check` để lint, typecheck và test.
PowerShell có thể dùng `npx.cmd` nếu policy chặn `npx.ps1`.
Workspace hiện có `@gymbase/mobile`, `@gymbase/web-admin`, `@gymbase/web-shared`; NuGet vẫn quản lý dependencies .NET riêng.

## Hướng dẫn cho nhóm

- [Onboarding Windows/macOS và Git workflow](docs/onboarding/README.md).
- [Kiến trúc và ranh giới module](docs/architecture/README.md).
- [Quyết định, khác biệt tài liệu và việc còn mở](docs/architecture/decisions.md).
- [Roadmap các task tiếp theo](docs/architecture/roadmap.md).
- [Quy tắc nghiệp vụ cần xác nhận](docs/business/README.md).
- [Hợp đồng API cần xây dựng](docs/api/README.md).
- [Báo cáo bàn giao REPO-01](docs/onboarding/repo-01-handoff.md).
- [Mobile base: kiến trúc, giới hạn và kiểm thử](docs/onboarding/mobile-base.md).
- [Chạy web quản trị](docs/onboarding/chay-web.md) và [Web base: kiến trúc, bảo mật, cách thêm màn](docs/onboarding/web-base.md).

Không commit `.env`, tokens, mật khẩu, signing keys hoặc dữ liệu người dùng.
Mobile sử dụng `apps/mobile/.env.example`; `.env.example` ở root dành cho hạ tầng
tương lai.

<!-- Ghi chú ban đầu của repository: nnHuy comment -->
