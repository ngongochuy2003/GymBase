# Docker

`Dockerfile.api` build backend thành hai image từ cùng một Dockerfile (build context là `apps/api`):

| Target | Image | Dùng để |
| --- | --- | --- |
| `runtime` | `gymbase-api` | Chạy `GymBase.API` bằng user không phải root, cổng 8080 trong container |
| `migrator` | `gymbase-migrator` | EF migrations bundle: áp migration lên database rồi thoát |
| `publish` | | Bản publish, dùng chung cho hai target trên |

Dockerfile này dùng chung cho cả hai môi trường: dev build từ mã nguồn ([deploy/development](../../deploy/development/README.md)),
production cũng build từ mã nguồn ngay trên máy chủ
([deploy/production](../../deploy/production/README.md)). Build thử ở local:

```bash
docker build -f infrastructure/docker/Dockerfile.api --target runtime -t gymbase-api apps/api
docker build -f infrastructure/docker/Dockerfile.api --target migrator -t gymbase-migrator apps/api
```

## Web: `Dockerfile.web`

Build trang quản trị và trang pháp lý thành một image nginx phục vụ file tĩnh (build context là **gốc repo**, vì cần
`pnpm-lock.yaml`; `Dockerfile.web.dockerignore` giữ cho context chỉ gồm phần web):

| Cổng trong container | Site | Nguồn |
| --- | --- | --- |
| 8080 | Trang quản trị (ứng dụng một trang) | `apps/web/admin` |
| 8081 | Trang pháp lý | `apps/web/legal` |

```bash
docker build -f infrastructure/docker/Dockerfile.web --build-arg VITE_API_URL=https://api.example.com -t gymbase-web .
```

`VITE_API_URL` bắt buộc và được nhúng vào bản build của trang quản trị. Container không lo HTTPS: nó đứng sau nginx biên
của [deploy/production](../../deploy/production/README.md). Cấu hình phục vụ ở `web/default.conf` (header bảo mật, cache,
trả `index.html` cho mọi đường dẫn của trang quản trị).

## Ghi chú

- Cần BuildKit (mặc định trong Docker hiện nay); Dockerfile dùng `COPY --parents` nên khai báo `# syntax=docker/dockerfile:1`.
- `restore` tách riêng (chỉ chép file `.csproj`) để sửa code không làm tải lại NuGet.
- Phiên bản `dotnet-ef` (`DOTNET_EF_VERSION`) phải khớp `Microsoft.EntityFrameworkCore.Design` ở `apps/api/Directory.Packages.props`;
  nâng EF thì nâng cả hai.
- Migration tạo trigger nên MySQL cần `log_bin_trust_function_creators=1` khi bật binary log (compose production), hoặc tắt binary log
  (`--skip-log-bin`, compose dev).
- `docker-compose.minio.yml` chạy MinIO riêng (cổng 9000, 9001) cho lúc chạy API bằng tay, khớp `appsettings.json`. Compose dev
  ([deploy/development](../../deploy/development/README.md)) có MinIO riêng ở cổng 9100, 9101; production có MinIO riêng trong compose của nó, không mở cổng ra ngoài.
- Expo dev server chạy ngoài Docker để debug emulator/thiết bị thật.
