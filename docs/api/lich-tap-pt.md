# Lịch tập của PT

> **Ngày viết:** 20/12/2026 · **Trạng thái:** đã triển khai · **Đối chiếu code:** 4bf6e1c (+ thay đổi chưa commit) · **Cập nhật:** 30/12/2026

Màn Lịch tập cho PT, và cho người tự tạo lộ trình cho mình, xem buổi tập của mọi lộ trình mình tạo theo tháng và theo tuần, rồi xóa hoặc dời một buổi từ
chính lịch. Trang này ghi các quyết định đã chốt, những gì đã bỏ so với đặc tả ban đầu và cách buổi tập liên hệ với lịch
của lộ trình. Hợp đồng lỗi nằm ở [quy-uoc-response.md](quy-uoc-response.md).

## 1. API

Cả ba nằm trên `LoTrinhController` (`/api/v1/mob/lo-trinh`), logic ở `LichTapService` (`BLLichTap`).

| Việc | Route | Ghi chú |
| --- | --- | --- |
| Xem lịch | `GET lich-tap?tu=&den=` | `yyyy-MM-dd`, gồm cả hai đầu, tối đa 42 ngày. Mỗi buổi kèm `dong_id`, `phien_ban` của lộ trình và `bai_tap` (tên, `so_set`, `so_lan`; chưa có ảnh và link) |
| Xóa buổi | `DELETE {id}/buoi-tap/{dongId}?phien_ban=` | 204 |
| Dời buổi | `POST {id}/buoi-tap/{dongId}/doi` | Body `{ngay, gio, phien_ban, hoan_tac?, thoi_luong_phut?}`; trả `{dong_id, phien_ban}` mới |

Lịch gồm mọi lộ trình **do chính người gọi tạo** (`nguoi_tao_id`): lộ trình PT giao cho học viên và lộ trình tự tạo cho mình
(`pt_id` là null). Buổi mà PT giao cho mình không nằm ở đây; quyền xóa, dời cũng xét theo `nguoi_tao_id`.

## 2. Quyết định đã chốt

- **Chỉ sửa từ ngày mai** (giờ Việt Nam). Buổi của hôm nay và quá khứ không xóa, không dời (`ROADMAP_FIELD_LOCKED`);
  check-in cũ giữ nguyên.
- **Mỗi lộ trình một buổi tập mỗi ngày.** Dời vào ngày lộ trình đó đã có buổi thì từ chối (`SCHEDULE_DAY_TAKEN`). Dời trong
  cùng ngày sang giờ khác thì được.
- **Ghi ngay từng thao tác**, không có bản nháp hay nút lưu. Mỗi lần xóa hoặc dời là một transaction, tăng `phien_ban`
  của lộ trình và báo học viên qua thông báo "lộ trình vừa được cập nhật" (tối đa một thông báo mỗi lộ trình mỗi ngày: thông
  báo dùng chung mã chống trùng `sua_lo_trinh:{id}:{ngày}` với lần sửa lộ trình có đổi lịch; lần chỉ đổi thông tin dùng mã riêng `sua_thong_tin_lo_trinh:`; đây không phải khóa chống gửi lặp của
  request, xem mục 4).
- **Lệch `phien_ban` trả 409.** App tải lại lịch và báo "Lịch vừa được sửa ở nơi khác". Mỗi lần xóa hoặc dời xong, các bảng
  chi tiết đang mở bị đóng vì các buổi còn lại mang phiên bản cũ.
- **Lộ trình đóng sớm hiện đến hết ngày đóng**; lộ trình đã xong vẫn hiện để xem lại. Lộ trình đã đóng không có nút Xóa, Dời
  và không kéo được (API trả `ROADMAP_CLOSED`).
- **Dời chỉ vào ngày từ ngày mai, trong khoảng ngày của lộ trình và trước ngày cuối**; ngày cuối chưa cho dời vào hoặc ra
  (`SCHEDULE_DATE_INVALID`), giống việc sửa lịch lộ trình vào ngày cuối. Dời đúng ngày, giờ và thời lượng cũ thì trả 400.
- **Đổi thời lượng đi chung đường với dời** (`thoi_luong_phut`, 1 đến 600, chỉ buổi đang chọn; bỏ trống thì giữ cũ), ở bảng
  Dời buổi. Giữ nguyên ngày giờ mà chỉ đổi thời lượng cũng được. Hoàn tác gửi lại thời lượng cũ.
- **Giờ bắt đầu là bội số của 15 phút, từ 05:00, giờ kết thúc không quá 24:00.** Buổi cũ có phút lẻ vẫn hiện đúng giờ cũ;
  quy tắc chỉ áp khi dời. Buổi thiếu thời lượng tính 60 phút.
- **Hoàn tác là một lần dời ngược.** App gửi `hoan_tac: true` để giờ cũ có phút lẻ vẫn về được chỗ cũ (vẫn không quá
  24:00).
- **Kéo thả** ở tab Tuần chỉ chọn được ô (ngày và hàng giờ), nên giờ đích luôn tròn `HH:00`; muốn giờ khác thì dùng nút Dời
  trong bảng chi tiết. Buổi sắp tới của hôm nay không kéo được vì API chỉ cho dời từ ngày mai.

## 3. Buổi tập liên hệ với lịch lộ trình

Buổi tập là dòng `lich_nhiem_vu` loại `buoi_tap`. Mỗi dòng ứng với đúng **một ngày**: `tuan` (tuần của lộ trình) cộng một
phần tử trong `cac_thu_trong_tuan`. Lịch tập tính bằng cùng bộ `LichNhiemVuCalculator` với kế hoạch lộ trình nên hai nơi
luôn khớp.

Xóa và dời dùng cùng đường ghi `GhiLichAsync` như sửa lộ trình (`SuaLoTrinhService`):

- **Xóa:** đóng dòng cũ ở hôm nay (`hieu_luc_den = hôm nay`, `trang_thai = ngung`).
- **Dời:** đóng dòng cũ như trên và thêm một dòng mới cùng tên, nhóm cơ, bài tập, thời lượng, nhắc giờ; `tuan` và thứ tính
  lại từ ngày đích (nên dời sang tuần khác của lộ trình vẫn đúng tuần và đúng thứ), `hieu_luc_tu` là ngày mai. Dòng mới có
  `Id` mới nên hoàn tác dùng `dong_id` trả về.
- Dòng buổi tập lặp nhiều ngày (không do app tạo) bị từ chối vì đóng cả dòng sẽ mất các ngày còn lại.

## 4. Đã bỏ so với đặc tả ban đầu

Đặc tả ban đầu không còn trong phạm vi; ghi lại để người sau không tìm nhầm. Cột sau chỉ nêu điều đã kiểm chứng trong code,
không suy đoán lý do của quyết định.

| Bỏ | Hiện trạng trong code |
| --- | --- |
| Ghép nhóm từ lịch | Không có API gộp buổi. Lộ trình nhóm chỉ có từ lúc tạo (`loai_lo_trinh = nhom`) |
| Gỡ một người khỏi buổi nhóm | Không có; buổi thuộc lộ trình, mọi thành viên cùng lịch |
| Mã chống gửi lặp | Không có khóa idempotency; `phien_ban` làm lần gửi thứ hai trên dữ liệu cũ nhận 409 |
| Chặn trùng giờ học viên giữa các PT | Không kiểm; chỉ kiểm trùng ngày trong cùng một lộ trình (`SCHEDULE_DAY_TAKEN`) |
| Thêm buổi mới từ lịch | Không có; thêm buổi làm ở form sửa lộ trình (`PUT lo-trinh/{id}`) |
| Bản nháp và "Lưu cả loạt" | Không có; mỗi thao tác ghi ngay và có Hoàn tác (chỉ cho dời) |

## 5. Giới hạn đã biết

- Nút Dời vẫn hiện ở ngày cuối lộ trình rồi API từ chối, vì app chưa biết ngày cuối của lộ trình.
- Kéo thả chỉ dời trong tuần đang hiện; sang tuần khác thì chuyển tuần trước rồi kéo.
- Kéo thả đã kiểm bằng test giả lập sự kiện, chưa thử trên máy thật.
