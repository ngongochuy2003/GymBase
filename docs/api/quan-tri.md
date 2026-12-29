# API quản trị

> **Ngày viết:** 27/12/2026 · **Cập nhật:** 29/12/2026 · **Trạng thái:** đã làm, trang web quản trị ([web-base.md](../onboarding/web-base.md)) dùng toàn bộ.

Mọi endpoint dưới đây nằm ở `/api/v1/web`, chỉ vai trò `Admin` gọi được; người khác nhận 403.

## 1. Endpoint

| Nhóm | Endpoint | Việc |
| --- | --- | --- |
| Tổng quan | `GET /tong-quan?so_ngay=30` | Số liệu của trang tổng quan, 7 đến 90 ngày |
| | `GET /tong-quan/viec-cho` | Số PT chờ duyệt, tệp cần xem, báo cáo chưa xử lý (số trên menu) |
| Tài khoản | `GET, POST /users`, `PUT /users/{id}` | Danh sách, tạo, sửa. Không có `DELETE` (405): ngừng dùng thì khóa |
| | `POST /users/{id}/xoa` | Xóa theo yêu cầu của người dùng: gỡ dữ liệu cá nhân, không khôi phục được; không áp dụng cho Admin (422 `USER_ADMIN_DELETE`) |
| | `GET /khang-cao?trang_thai=cho_duyet` | Yêu cầu mở khóa do người bị khóa gửi từ app, mới nhất trước |
| | `POST /khang-cao/{id}/duyet`, `.../tu-choi` `{ phan_hoi }` | Duyệt là mở khóa; từ chối bắt buộc có lý do, người bị khóa đọc được. Mở khóa ở màn tài khoản cũng đóng yêu cầu đang chờ |
| | `GET /users/{id}/ho-so` | Hồ sơ trên app, gói, thiết bị, số bài viết, số lần bị báo cáo |
| | `POST /users/{id}/khoa`, `/mo-khoa` | Khóa kèm lý do và thu hồi mọi phiên; mở khóa |
| | `POST /users/{id}/reset-password` | Đặt lại mật khẩu, thu hồi mọi phiên |
| | `GET /users/{id}/phien`, `POST /users/{id}/phien/{phienId}/thu-hoi`, `POST /users/{id}/thu-hoi-phien` | Xem và đóng phiên đăng nhập |
| | `POST /users/{id}/tat-hai-lop` | Gỡ hai lớp cho Admin khác bị mất điện thoại |
| Xác minh PT | `GET /xac-minh-pt`, `GET /xac-minh-pt/{taiKhoanId}` | Hàng chờ (chờ lâu nhất trước) và chi tiết kèm chứng chỉ |
| | `POST /xac-minh-pt/{taiKhoanId}/duyet`, `/tu-choi`, `/thu-hoi` | Quyết định; từ chối và thu hồi phải có lý do |
| Kiểm duyệt tệp | `/kiem-duyet/...` | Xem [kiem-duyet-anh-video.md](../architecture/kiem-duyet-anh-video.md) |
| Báo cáo | `GET /bao-cao`, `POST /bao-cao/{id}/xu-ly` | Danh sách kèm nội dung bị báo cáo; `an_khan_cap` ẩn luôn nội dung |
| Bài viết | `GET /quan-ly-bai-viet`, `POST /quan-ly-bai-viet/{id}/an`, `/hien` | Ẩn phải có lý do; hiện lại |
| | `GET /quan-ly-bai-viet/binh-luan`, `POST /quan-ly-bai-viet/binh-luan/{id}/an`, `/hien` | Như trên, cho bình luận |
| Danh mục | `GET /danh-muc/loai`, `GET, POST /danh-muc`, `PUT /danh-muc/{id}` | Không xóa, chỉ ẩn bằng `dang_dung = false` |
| Gói dịch vụ | `GET, POST /goi-dich-vu`, `PUT /goi-dich-vu/{id}` | Hạn mức lộ trình của gói; `null` là không giới hạn |
| | `GET /goi-dich-vu/{id}/tai-khoan`, `POST /goi-dich-vu/{id}/gan` | Ai đang dùng gói; đổi gói cho một tài khoản |
| Lộ trình | `GET /lo-trinh` | Chỉ xem: tên, PT, số học viên, trạng thái. Không có dữ liệu sức khỏe |
| Thông báo | `GET, POST /thong-bao-he-thong` | Gửi cho tất cả, chỉ PT hoặc chỉ học viên; xem tiến độ gửi |
| Nhật ký | `GET /nhat-ky` | Thao tác của Admin, mới nhất trước |
| Hai lớp | `POST /auth/hai-lop/khoi-tao`, `/bat`, `/tat` | Admin tự bật, tắt cho mình ([xac-thuc.md](xac-thuc.md), mục 5.1) |

## 2. Quy tắc

**Xác minh PT**

- Lý do từ chối trả cho chính PT ở `GET /mob/ho-so` và `GET /mob/ho-so/{id}` (`ly_do_tu_choi`), người khác không thấy.
- PT lưu lại hồ sơ khi đang `tu_choi` thì hồ sơ về `dang_xem_xet` và lý do cũ bị xóa.
- Thiếu chứng chỉ vẫn duyệt được; trang quản trị hiện cảnh báo.
- Thu hồi xác minh: lộ trình đang chạy vẫn chạy tiếp, PT không mời thêm được học viên.
- Mỗi quyết định gửi thông báo loại `xac_minh_pt` cho PT.
- Trạng thái đã đổi so với lúc Admin mở hồ sơ (hai Admin cùng xử lý) thì trả 422 `PT_VERIFICATION_STATE_CHANGED`.

**Bài viết**

- Chỉ tác giả sửa, xóa được bài của mình; Admin không sửa lời người khác, chỉ ẩn hoặc hiện.
- Bài bị Admin ẩn thì tác giả không tự hiện lại được.
- Bài đang ẩn, bản nháp và bài riêng tư trả 404 cho người khác, kể cả khi thích hay bình luận.

**Gói dịch vụ**

- Mỗi tài khoản có tối đa một gói còn hiệu lực. Gán gói mới thì gói cũ kết thúc ngay. Không có thanh toán.
- Tài khoản chưa được gán gói, hoặc gói đã hết hạn, dùng gói mặc định.
- Hạn mức mới chỉ áp cho lộ trình tạo sau đó.

**Thông báo hàng loạt**

- `POST` chỉ ghi một dòng `dot_thong_bao`; worker phát theo lô (`ThongBao:DotThongBaoBatchSize`, mặc định 500) và nhớ con trỏ
  nên khởi động lại giữa chừng không gửi trùng hay bỏ sót.
- Người đã tắt loại `he_thong` vẫn thấy trong hộp thư, không nhận push. Gửi rồi không thu hồi được.

**Số liệu tổng quan**

- "Người dùng" và "tài khoản mới" không tính Admin. Ngày tính theo giờ Việt Nam.

**Nhật ký**

- Ghi cùng transaction với thao tác vào `lich_su_chinh_sua`, không có API sửa hay xóa.
- Không ghi mật khẩu, token, email, số điện thoại, dữ liệu sức khỏe.
- Mở tệp riêng tư để kiểm duyệt cũng để lại một dòng.

## 3. Admin không xem được

Tin nhắn và cuộc gọi riêng (trừ đúng tin bị báo cáo), cân nặng, số đo, ảnh cơ thể, ảnh bữa ăn trong lộ trình.

## 4. Thêm một thao tác quản trị

1. Controller ở `GymBase.API/Controllers`, `[Authorize(Roles = AppRoles.Admin)]`.
2. Ghi nhật ký bằng `INhatKyQuanTri.BLGhiAsync` trong cùng transaction. Loại đối tượng hay hành động mới thì thêm vào enum
   `LoaiDoiTuongLichSu`, `HanhDongLichSu` và tạo migration (hai cột có `CHECK`).
3. Thêm nhãn tiếng Việt vào `apps/web/admin/src/features/nhat-ky/config/nhan-nhat-ky.ts`.
4. Test quyền ở `QuanTriTaiKhoanTests` (người thường gọi phải 403).
