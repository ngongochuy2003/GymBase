# 13. Thay đổi schema: Kiểm duyệt ảnh & video (V1)

> **Ngày viết:** 19/12/2026 · **Trạng thái:** đã tạo EF Core migration `20261218091941_ThemKiemDuyetAnhVideo` ([20261218091941_ThemKiemDuyetAnhVideo.cs](../../apps/api/src/Data/GymBase.Persistence/Migrations/20261218091941_ThemKiemDuyetAnhVideo.cs)) · **Áp dụng:** MySQL 8.4 (`utf8mb4`, UUIDv7 `varchar(36)`, thời gian UTC `datetime(6)`)

## Tổng quan quan hệ dữ liệu

```mermaid
erDiagram
    tai_khoan ||--o| ho_so_nguoi_dung : "có hồ sơ"
    tai_khoan ||--o{ tep_tin : "tải lên"
    tep_tin |o--o{ ho_so_nguoi_dung : "ảnh đại diện / ảnh đại diện chờ duyệt"
    tep_tin ||--o{ kiem_duyet_job : "xếp hàng quét AI"
    tep_tin ||--o{ ket_qua_kiem_duyet : "lịch sử điểm và quyết định"
    tep_tin ||--o{ khieu_nai_kiem_duyet : "khiếu nại xem xét lại"
    tai_khoan |o--o{ ket_qua_kiem_duyet : "Admin duyệt"
    tai_khoan ||--o{ khieu_nai_kiem_duyet : "gửi khiếu nại"
    tai_khoan |o--o{ khieu_nai_kiem_duyet : "Admin xử lý"
    tai_khoan ||--o{ bao_cao_vi_pham : "báo cáo"
    tai_khoan |o--o{ bao_cao_vi_pham : "Admin xử lý"
```

Tóm tắt phạm vi migration:
- **Thêm mới 3 bảng:** `kiem_duyet_job`, `ket_qua_kiem_duyet`, `khieu_nai_kiem_duyet`.
- **Mở rộng 6 bảng hiện có:** `tep_tin` (+7 cột), `ho_so_nguoi_dung` (+1 cột + 1 FK), `tai_khoan` (+1 cột), `bao_cao_vi_pham` (+2 cột, đổi 2 index, mở rộng `CHECK`), `bai_viet` (mở rộng `CHECK`), `lich_su_chinh_sua` (mở rộng 2 `CHECK`).
- **Không xóa cột/bảng nào**, tương thích ngược hoàn toàn với dữ liệu đang có.

---

## Phần 1. Các bảng tạo mới

### 1.1. `kiem_duyet_job`

**Tác dụng:** Hàng đợi kiểm duyệt AI bền vững lưu trực tiếp trong MySQL (không cần Redis/RabbitMQ ở V1). Hỗ trợ worker nhận việc nguyên tử theo cơ chế lease (`lease_until` + `lock_token`), retry backoff khi AI lỗi và chống chạy trùng/ghi đè bản mới.

| Cột | Kiểu MySQL | Null | Mặc định | Ghi chú |
| --- | --- | --- | --- | --- |
| `Id` | `varchar(36)` | Không | — | PK (UUIDv7) |
| `tep_tin_id` | `varchar(36)` | Không | — | FK → `tep_tin(Id)` (`RESTRICT`) |
| `object_version_hash` | `varchar(128)` | Không | — | ETag/hash cố định của tệp tại thời điểm confirm |
| `policy_version` | `varchar(32)` | Không | — | Phiên bản chính sách kiểm duyệt (VD: `v1.0`) |
| `trang_thai` | `varchar(16)` | Không | `'cho'` | Enum: `cho`, `dang_chay`, `xong`, `loi` |
| `so_lan_thu` | `int` | Không | — | Số lần worker đã chạy thử (`>= 0`) |
| `thoi_diem_chay_tiep` | `datetime(6)` | Không | — | Mốc UTC sớm nhất cho phép chạy lại (retry backoff) |
| `lease_until` | `datetime(6)` | Có | `NULL` | Hạn giữ việc của worker; quá hạn thì worker khác thu hồi |
| `lock_token` | `varchar(64)` | Có | `NULL` | Mã khóa duy nhất của lượt claim hiện tại |
| `loi_cuoi` | `text` | Có | `NULL` | Thông điệp lỗi gần nhất nếu thất bại |
| `ngay_tao` | `datetime(6)` | Không | — | UTC |
| `ngay_cap_nhat` | `datetime(6)` | Có | `NULL` | UTC |

- **Ràng buộc `CHECK`:**
  - `CK_kiem_duyet_job_so_lan_thu`: `` `so_lan_thu` >= 0 ``
  - `CK_kiem_duyet_job_trang_thai`: `` `trang_thai` IN ('cho', 'dang_chay', 'xong', 'loi') ``
- **Indexes:**
  - `UNIQUE` `IX_kiem_duyet_job_tep_tin_id_object_version_hash_policy_version` trên `(tep_tin_id, object_version_hash, policy_version)` — đảm bảo idempotency.
  - `IX_kiem_duyet_job_trang_thai_thoi_diem_chay_tiep_ngay_tao` trên `(trang_thai, thoi_diem_chay_tiep, ngay_tao)` — worker lấy job sẵn sàng.
  - `IX_kiem_duyet_job_trang_thai_lease_until` trên `(trang_thai, lease_until)` — thu hồi job bị treo khi worker crash.

---

### 1.2. `ket_qua_kiem_duyet`

**Tác dụng:** Lưu lịch sử đầy đủ các lần kiểm duyệt (của AI tự động lẫn quyết định thủ công của Admin) cho mỗi tệp tin, phục vụ sắp xếp hàng chờ ưu tiên, nhảy mốc video và đối soát audit.

| Cột | Kiểu MySQL | Null | Mặc định | Ghi chú |
| --- | --- | --- | --- | --- |
| `Id` | `varchar(36)` | Không | — | PK (UUIDv7) |
| `tep_tin_id` | `varchar(36)` | Không | — | FK → `tep_tin(Id)` (`RESTRICT`) |
| `model_version` | `varchar(64)` | Không | — | VD: `falconsai-nsfw-v1@96cb0d0342c7`, `technical-validator`, `admin-review` |
| `policy_version` | `varchar(32)` | Không | — | Phiên bản chính sách lúc đánh giá |
| `diem_toi_da` | `double` | Không | — | Điểm rủi ro cao nhất `[0, 1]` (với video là `max(score)` các khung) |
| `ma_ly_do` | `varchar(64)` | Có | `NULL` | Mã lý do theo nhóm chính sách hoặc mã lỗi kỹ thuật |
| `moc_thoi_gian_gan_co` | `json` | Có | `NULL` | Mảng mốc giây video bị gắn cờ: `[{"offset_sec": 4.5, "score": 0.88}]` |
| `quyet_dinh` | `varchar(24)` | Không | — | Enum: `da_duyet`, `can_xem_xet`, `tu_choi`, `bi_go`, `khoi_phuc` |
| `nguoi_duyet_id` | `varchar(36)` | Có | `NULL` | FK → `tai_khoan(Id)` (`RESTRICT`); `NULL` nếu do AI quyết định |
| `ghi_chu` | `text` | Có | `NULL` | Ghi chú của Admin hoặc chi tiết lỗi kỹ thuật |
| `ngay_duyet` | `datetime(6)` | Không | — | UTC |

- **Ràng buộc `CHECK`:**
  - `CK_ket_qua_kiem_duyet_diem`: `` `diem_toi_da` >= 0 AND `diem_toi_da` <= 1 ``
  - `CK_ket_qua_kiem_duyet_quyet_dinh`: `` `quyet_dinh` IN ('da_duyet', 'can_xem_xet', 'tu_choi', 'bi_go', 'khoi_phuc') ``
- **Indexes:**
  - `IX_ket_qua_kiem_duyet_tep_tin_id_ngay_duyet` trên `(tep_tin_id ASC, ngay_duyet DESC)` — lấy kết quả mới nhất và lịch sử của tệp.
  - `IX_ket_qua_kiem_duyet_quyet_dinh_diem_toi_da` trên `(quyet_dinh ASC, diem_toi_da DESC)` — ưu tiên hàng chờ điểm cao.
  - `IX_ket_qua_kiem_duyet_nguoi_duyet_id` trên `(nguoi_duyet_id)`.

---

### 1.3. `khieu_nai_kiem_duyet`

**Tác dụng:** Lưu yêu cầu xem xét lại của chủ sở hữu khi ảnh/video bị từ chối hoặc gỡ bỏ. Mỗi người dùng chỉ được gửi tối đa 1 khiếu nại cho mỗi tệp tin.

| Cột | Kiểu MySQL | Null | Mặc định | Ghi chú |
| --- | --- | --- | --- | --- |
| `Id` | `varchar(36)` | Không | — | PK (UUIDv7) |
| `tep_tin_id` | `varchar(36)` | Không | — | FK → `tep_tin(Id)` (`RESTRICT`) |
| `nguoi_khieu_nai_id` | `varchar(36)` | Không | — | FK → `tai_khoan(Id)` (`RESTRICT`) |
| `ly_do` | `text` | Không | — | Giải trình của người dùng |
| `trang_thai` | `varchar(20)` | Không | `'moi'` | Enum: `moi`, `dang_xem_xet`, `chap_nhan`, `tu_choi` |
| `nguoi_xu_ly_id` | `varchar(36)` | Có | `NULL` | FK → `tai_khoan(Id)` (`RESTRICT`) |
| `ghi_chu_xu_ly` | `text` | Có | `NULL` | Ghi chú của Admin khi xử lý khiếu nại |
| `ngay_tao` | `datetime(6)` | Không | — | UTC |
| `ngay_xu_ly` | `datetime(6)` | Có | `NULL` | UTC |

- **Ràng buộc `CHECK`:**
  - `CK_khieu_nai_kiem_duyet_trang_thai`: `` `trang_thai` IN ('moi', 'dang_xem_xet', 'chap_nhan', 'tu_choi') ``
- **Indexes:**
  - `UNIQUE` `IX_khieu_nai_kiem_duyet_tep_tin_id_nguoi_khieu_nai_id` trên `(tep_tin_id, nguoi_khieu_nai_id)` — chặn spam nhiều khiếu nại trên cùng tệp.
  - `IX_khieu_nai_kiem_duyet_trang_thai_ngay_tao` trên `(trang_thai, ngay_tao)`.
  - `IX_khieu_nai_kiem_duyet_nguoi_khieu_nai_id`, `IX_khieu_nai_kiem_duyet_nguoi_xu_ly_id`.

---

## Phần 2. Các bảng hiện có được sửa đổi

### 2.1. Bảng `tep_tin`

**Cột thêm mới (7 cột):**

| Cột | Kiểu MySQL | Null | Mặc định | Lý do |
| --- | --- | --- | --- | --- |
| `trang_thai_kiem_duyet` | `varchar(24)` | Không | `'khong_can'` | Trạng thái tiền kiểm/hậu kiểm; dữ liệu cũ và PDF/audio giữ `'khong_can'` |
| `object_version_hash` | `varchar(128)` | Có | `NULL` | ETag/hash bản tệp cố định lúc confirm, khớp với `kiem_duyet_job` |
| `thoi_luong_giay` | `double` | Có | `NULL` | Thời lượng video (giây) xác minh bởi `ffprobe` |
| `chieu_rong` | `int` | Có | `NULL` | Chiều rộng ảnh/video (px) |
| `chieu_cao` | `int` | Có | `NULL` | Chiều cao ảnh/video (px) |
| `ma_ly_do_kiem_duyet` | `varchar(64)` | Có | `NULL` | Mã lý do khi bị từ chối hoặc gỡ bỏ để trả nhanh cho Mobile |
| `ngay_duyet` | `datetime(6)` | Có | `NULL` | Thời điểm duyệt phát hành (UTC) |

**Ràng buộc & Index thay đổi:**
- Cập nhật `CK_tep_tin_trang_thai`: bổ sung `'bi_go'` → `('cho_tai_len', 'da_tai_len', 'da_lien_ket', 'loi', 'da_xoa', 'bi_go')`.
- Thêm mới `CK_tep_tin_trang_thai_kiem_duyet`: `('khong_can', 'cho_kiem_duyet', 'dang_kiem_duyet', 'da_duyet', 'can_xem_xet', 'tu_choi', 'bi_go')`.
- Thêm index `IX_tep_tin_trang_thai_kiem_duyet_ngay_tao` trên `(trang_thai_kiem_duyet, ngay_tao)`.

---

### 2.2. Bảng `ho_so_nguoi_dung`

**Cột thêm mới (1 cột):**

| Cột | Kiểu MySQL | Null | Mặc định | Lý do |
| --- | --- | --- | --- | --- |
| `anh_dai_dien_cho_duyet_tep_tin_id` | `varchar(36)` | Có | `NULL` | Lưu ảnh đại diện mới đang chờ kiểm duyệt, giữ nguyên `anh_dai_dien_tep_tin_id` cũ hiển thị cho người khác cho tới khi duyệt xong |

**Ràng buộc & Index thêm mới:**
- FK `FK_ho_so_nguoi_dung_tep_tin_anh_dai_dien_cho_duyet_tep_tin_id` → `tep_tin(Id)` (`RESTRICT`).
- Index `IX_ho_so_nguoi_dung_anh_dai_dien_cho_duyet_tep_tin_id`.

---

### 2.3. Bảng `tai_khoan`

**Cột thêm mới (1 cột):**

| Cột | Kiểu MySQL | Null | Mặc định | Lý do |
| --- | --- | --- | --- | --- |
| `ngay_dong_y_dieu_khoan` | `datetime(6)` | Có | `NULL` | Mốc UTC người dùng xác nhận Điều khoản cộng đồng UGC (đáp ứng Apple 1.2 & Google Play) |

---

### 2.4. Bảng `bao_cao_vi_pham`

**Cột thêm mới (2 cột):**

| Cột | Kiểu MySQL | Null | Mặc định | Lý do |
| --- | --- | --- | --- | --- |
| `ghi_chu_xu_ly` | `text` | Có | `NULL` | Ghi chú kết quả xử lý của Admin |
| `muc_do_nghiem_trong` | `tinyint(1)` | Không | `0` (`false`) | Đánh dấu báo cáo nghiêm trọng cần ưu tiên hàng đầu và hỗ trợ ẩn khẩn cấp |

**Ràng buộc & Index thay đổi:**
- Cập nhật `CK_bao_cao_vi_pham_loai_doi_tuong`: bổ sung `'tep_tin'` → `('bai_viet', 'tuong_tac_bai_viet', 'tai_khoan', 'tin_nhan', 'tep_tin')`.
- Thay `IX_bao_cao_vi_pham_nguoi_bao_cao_id` bằng `IX_bao_cao_vi_pham_nguoi_bao_cao_id_loai_doi_tuong_doi_tuong_id` trên `(nguoi_bao_cao_id, loai_doi_tuong, doi_tuong_id)` — tối ưu kiểm tra chống report spam.
- Thay `IX_bao_cao_vi_pham_trang_thai_ngay_tao` bằng `IX_bao_cao_vi_pham_trang_thai_muc_do_nghiem_trong_ngay_tao` trên `(trang_thai, muc_do_nghiem_trong, ngay_tao)` — tối ưu sắp xếp hàng chờ Admin.

---

### 2.5. Bảng `bai_viet` & `lich_su_chinh_sua` (chỉ mở rộng `CHECK` constraint)

- **`bai_viet` (`CK_bai_viet_trang_thai`):** bổ sung `'cho_kiem_duyet'` → `('nhap', 'cho_kiem_duyet', 'da_dang', 'an', 'go_bo')`.
- **`lich_su_chinh_sua` (`CK_lich_su_chinh_sua_hanh_dong`):** bổ sung `'kiem_duyet'`, `'xem_tep_rieng_tu'` (ghi audit khi Admin duyệt hoặc xem tệp riêng tư).
- **`lich_su_chinh_sua` (`CK_lich_su_chinh_sua_loai_doi_tuong`):** bổ sung `'tep_tin'`, `'khieu_nai_kiem_duyet'`.

---

## Phần 3. Tính tương thích ngược & Hướng dẫn áp migration

- **An toàn với dữ liệu hiện tại:**
  - Mọi dòng `tep_tin` đã tồn tại trước khi áp migration tự nhận `trang_thai_kiem_duyet = 'khong_can'`, tiếp tục hiển thị bình thường không gián đoạn.
  - Mọi dòng `bao_cao_vi_pham` cũ tự nhận `muc_do_nghiem_trong = 0`.
  - Không có thao tác `DROP COLUMN` hay `DROP TABLE` nào trong `Up()`.
- **Áp migration ở môi trường dev:**
  ```powershell
  cd apps/api
  dotnet ef database update --project src/Data/GymBase.Persistence --startup-project src/Host/GymBase.API
  ```
- **Áp migration ở production:** Chạy bước `migrate` trong `deploy/production/compose.yml` sau khi sao lưu DB:
  ```bash
  docker compose --env-file .env --profile tools run --rm migrate
  ```
- **Rollback (nếu cần):** Migration đã sinh đầy đủ phương thức `Down()` khôi phục về trạng thái trước `20261218091941_ThemKiemDuyetAnhVideo`.
