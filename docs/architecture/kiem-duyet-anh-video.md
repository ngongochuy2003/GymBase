# Kiểm duyệt Ảnh & Video (V1)

> **Ngày viết:** 18/12/2026 · **Trạng thái:** đã triển khai nền tảng V1 (AI service offline CPU, DB & migration `ThemKiemDuyetAnhVideo`, vùng `quarantine/` vs `approved/`, worker `KiemDuyetWorker`, API Mobile status/appeal/báo cáo, đầu API Admin chờ sẵn, feature `kiem-duyet` trên Mobile) · **Nguồn:** `GymBase_V1_Giai_phap_kiem_duyet_anh_video.docx`

## 1. Kiến trúc & Phạm vi áp dụng

- **Chi phí API AI:** 0 đồng. Dùng `Falconsai/nsfw_image_detection` (Apache-2.0, `safetensors`, chạy offline CPU) + `FFmpeg/ffprobe` trong container nội bộ `services/moderation-ai`.
- **Phạm vi tiền kiểm:** Áp dụng cho **toàn bộ** media ảnh và video (`post`, `avatar`, `gym_photo`, `progress`, `check_in`, `lo_trinh`, `tin_nhan_anh`, `tin_nhan_video`). Không quét cuộc gọi trực tiếp V1, PDF (`chung_chi_pt`) và ghi âm (`tin_nhan_ghi_am`).
- **Luồng bắt buộc:**
  1. Mobile xin form upload (`POST /api/v1/mob/files/upload-url`) → POST lên `tmp/{id}` → gọi `POST /api/v1/mob/files/{id}/confirm`.
  2. Khi `Storage:RequireModerationBeforePublish = true`: backend copy tệp sang `quarantine/{s3_key}`, đặt `trang_thai_kiem_duyet = cho_kiem_duyet`, ghi `object_version_hash` và tạo `kiem_duyet_job`.
  3. `KiemDuyetWorker` nhận job bằng `lease_until` + `lock_token`, gọi `services/moderation-ai` qua HTTP nội bộ (`X-Internal-Api-Key`), ghi `ket_qua_kiem_duyet`:
     - `APPROVED` (`s < 0.30`): chạy `SkiaImageProcessor` bỏ EXIF + tính blurhash (ảnh), phát hành bản sạch sang `{s3_key}`, mở hiển thị đối tượng đích qua `IKiemDuyetHoanTatHandler`.
     - `REVIEW` (`0.30 ≤ s < 0.95`, hoặc `s ≥ 0.95` ưu tiên cao): giữ ở `quarantine/`, đẩy vào hàng chờ Admin.
     - Lỗi kỹ thuật tệp (HTTP 422 từ AI — file hỏng, video quá 30s / vượt 720p): từ chối kỹ thuật (`tu_choi`).
     - Lỗi hệ thống/mạng: retry exponential backoff (30s → 2p → 10p), tối đa 3 lần rồi chuyển `can_xem_xet` (**tuyệt đối không tự duyệt**).
  4. `IFileUrlProvider` chỉ cấp presigned GET cho người khác khi `trang_thai_kiem_duyet` là `da_duyet` hoặc `khong_can`.

## 2. Đầu API Mobile & API Admin chờ sẵn

### Mobile (`/api/v1/mob/...`, yêu cầu đăng nhập)
| Endpoint | Chức năng |
| --- | --- |
| `GET /api/v1/mob/files/{id}/status` | Tra cứu trạng thái kiểm duyệt của tệp (chỉ chủ sở hữu) |
| `POST /api/v1/mob/files/{id}/appeal` | Gửi yêu cầu xem xét lại (khi bị từ chối/gỡ, tối đa 1 lần/tệp) |
| `POST /api/v1/mob/bao-cao` | Báo cáo bài viết, bình luận, tệp tin, tin nhắn, tài khoản (chống report spam) |

### Admin Web (`/api/v1/web/...`, chỉ vai trò `Admin`)
| Endpoint | Chức năng |
| --- | --- |
| `GET /api/v1/web/kiem-duyet/hang-cho` | Hàng chờ duyệt ưu tiên (`score >= 0.95` → khiếu nại mở → điểm giảm dần) |
| `GET /api/v1/web/kiem-duyet/{id}` | Chi tiết tệp, điểm AI, mốc video `flagged_offsets`, URL xem trước ≤ 3 phút (ghi audit nếu tệp riêng tư) |
| `POST /api/v1/web/kiem-duyet/{id}/quyet-dinh` | Ra quyết định `APPROVE` / `REJECT` / `HIDE` / `RESTORE` |
| `GET /api/v1/web/kiem-duyet/thong-ke` | Thống kê số lượng theo trạng thái, độ sâu hàng đợi, tỷ lệ tự động hóa |
| `GET /api/v1/web/bao-cao` | Danh sách báo cáo cộng đồng (ưu tiên `muc_do_nghiem_trong`) |
| `POST /api/v1/web/bao-cao/{id}/xu-ly` | Xử lý báo cáo, hỗ trợ cờ `an_khan_cap` ẩn ngay bài viết vi phạm |

## 3. Chạy Benchmark & Nghiệm thu QA trên tập dữ liệu thật

Trước khi mở công khai toàn bộ, đặt dữ liệu kiểm thử (tách tập hiệu chuẩn và tập nghiệm thu, tối thiểu 300 ảnh gym hợp lệ + 100 ảnh vi phạm hợp pháp + clip test) vào `services/moderation-ai/benchmark_data/` và chạy:

```powershell
cd services/moderation-ai
.\.venv\Scripts\python.exe scripts/benchmark.py --data-dir ./benchmark_data --threads 2
```

- **Mục tiêu Pilot:** Recall ≥ 50%, Automation Rate ≥ 50%, False Positive tự từ chối ảnh gym ≤ 2%.
- **Mục tiêu Go-Live V1:** Recall nội dung tình dục rõ ràng ≥ 95%, False Positive tự từ chối ảnh gym ≤ 1%.
