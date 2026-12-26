# Phân quyền

> **Trạng thái:** đã làm: policy theo hồ sơ, kiểm tra PT đã xác minh, kiểm người quản lý lộ trình, endpoint
> `GET /auth/quyen-han`, quyền đọc check-in và ảnh check-in, quyền đánh giá check-in, quyền xem ảnh cơ thể, quyền đọc tiến độ và lịch sử check-in, quyền đóng và sửa lộ trình. Đăng nhập và token:
> [xac-thuc.md](xac-thuc.md).

## 1. Ba lớp, mỗi lớp trả lời một câu hỏi

| Lớp | Câu hỏi | Nguồn dữ liệu | Cách dùng |
| --- | --- | --- | --- |
| 1. Vai trò hệ thống | Có phải quản trị không? | `vai_tro` (`Admin` hoặc `User`) trong token | `[Authorize(Policy = AppPolicies.RequireAdmin)]` |
| 2. Năng lực theo hồ sơ | Được dùng chức năng này không? | `ho_so_nguoi_dung`, `ho_so_pt.trang_thai_xac_minh` và `tai_khoan.dang_hoat_dong`, **đọc DB mỗi request** | `[Authorize(Policy = AppPolicies.RequirePtProfile)]`... |
| 3. Quyền trên bản ghi | Có quyền với đúng bản ghi này không? | `lo_trinh.nguoi_tao_id`; `lo_trinh_thanh_vien` | Gọi `TruyCapService` trong hàm BL |

Không lớp nào thay được lớp khác. Policy chỉ cho biết "là PT đã xác minh", không cho biết PT đó có phải PT của học viên này.
Ẩn nút trên app không phải bảo mật: backend luôn kiểm tra lại.

## 2. Ai làm được gì

| Trạng thái của tài khoản | Có hồ sơ | Là PT | Quản lý học viên |
| --- | --- | --- | --- |
| Chưa chọn nhóm (chưa có `ho_so_nguoi_dung`) | Không | Không | Không |
| `hoc_vien` | Có | Không | Không, kể cả khi `trang_thai_xac_minh` đã là `da_xac_minh` |
| `pt` hoặc `ca_hai`, chưa `da_xac_minh` | Có | Có | Không |
| `pt` hoặc `ca_hai`, `da_xac_minh`, tài khoản đang hoạt động | Có | Có | **Có** (phạm vi theo lộ trình, chưa làm) |
| `pt` hoặc `ca_hai`, `da_xac_minh`, tài khoản bị khóa | Có | Có | Không |
| `Admin` | Theo hồ sơ như người khác | Theo hồ sơ | Không tự có |

`loai_nguoi_dung` chỉ cho biết nhóm, không tự cấp quyền. Khóa PT bằng `tai_khoan.dang_hoat_dong = false`, không thêm trạng thái mới
vào `trang_thai_xac_minh`. `Admin` không tự xem được ảnh bữa ăn, cân nặng hay tin nhắn của học viên; truy cập dữ liệu riêng cần
quyền riêng có ghi lịch sử (chưa làm). Việc Admin làm được: [quan-tri.md](quan-tri.md).

## 3. Policy (lớp 2)

Tên ở `GymBase.Base.Auth.AppPolicies`. Thỏa điều kiện thì qua, không thì 403 (chưa đăng nhập là 401).

| Policy | Điều kiện |
| --- | --- |
| `RequireAdmin` | `vai_tro` trong token là `Admin` |
| `RequireProfile` | Đã chọn nhóm |
| `RequirePtProfile` | Có hồ sơ PT (`pt` hoặc `ca_hai`), kể cả chưa xác minh |
| `RequireVerifiedPt` | PT `da_xac_minh` và tài khoản không bị khóa |

Ba policy sau đọc DB mỗi request nên đổi hồ sơ hoặc khóa tài khoản có hiệu lực ở request kế tiếp, không phải đợi token hết hạn
(15 phút). `vai_tro` thì vẫn lấy từ token, nên đổi `vai_tro` của một người chỉ có hiệu lực ở lần refresh kế tiếp. Mỗi request dùng
policy hồ sơ tốn một đến hai truy vấn nhẹ theo khóa chính.

## 4. Quyền trên bản ghi (lớp 3)

`TruyCapService` (`GymBase.BLBiz`) có `BLKiemTraPtDaXacMinhAsync(ptId)`, ném `ForbiddenException` (403) mã `PT_NOT_VERIFIED`,
và `BLLaNguoiQuanLy` / `BLKiemTraNguoiQuanLy(loTrinh, taiKhoanId, loiNhan)`: người quản lý lộ trình là người tạo, người khác nhận 403 với câu `loiNhan` (bỏ trống là "Chỉ người quản lý lộ trình xem được."). Riêng đầu màn và kế hoạch của một lộ trình thì thành viên
đang được mời, đang tham gia hoặc đã kết thúc cũng xem được (chỉ thấy dòng thành viên của mình); trả lời lời mời chỉ
người được mời (`LoiMoiService`). Đóng sớm (`DongLoTrinhService`) và nạp, ghi bản sửa kế hoạch (`SuaLoTrinhService`) chỉ người quản lý, khi lộ trình đang hoạt động. Nhiệm vụ theo ngày (`NhiemVuService`) chỉ cho người quản lý và thành viên đang tham gia; chỉ người quản
lý thấy ai trong nhóm đã làm. Mọi hàm nhận id người gọi từ nơi đáng tin (token, bản ghi trong DB), **không bao giờ lấy từ body**.

Dữ liệu của một học viên trong lộ trình (`BLDuocDocDuLieu`): chính học viên, hoặc người quản lý của lộ trình chứa dữ liệu,
kể cả sau khi đóng (adr.md, N75). Check-in và ảnh check-in (`CheckInFileTruyCapPolicy`) dùng hàm này. Gửi check-in chỉ cho
thành viên đang tham gia lộ trình còn chạy; sửa chỉ cho người đã gửi. Đánh giá (`DanhGiaCheckInService`) chỉ cho PT phụ
trách (`lo_trinh.pt_id`) khi lộ trình còn chạy, nên lộ trình tự tạo không ai đánh giá; hàng chờ duyệt chỉ gồm lộ trình đó,
lọc theo lộ trình người khác quản lý thì 403. Duyệt nhiều bản một lần kiểm quyền
trên mọi bản trước khi ghi: có một bản không phải của PT đó thì cả lần bị từ chối. Không kiểm lại PT còn xác minh lúc đánh
giá: Admin thu hồi xác minh ([quan-tri.md](quan-tri.md)) thì lộ trình đang chạy vẫn tiếp tục. V1 chưa dùng
`pham_vi_chia_se`.

Tiến độ và lịch sử check-in (`TienDoService`, `BLKiemTraDocThanhVien`): chính học viên đó hoặc người quản lý lộ trình, kể cả
sau khi đóng; học viên phải đang tham gia, đã kết thúc hoặc bị chấm dứt (người chưa chấp nhận không có dữ liệu). Học viên cùng
nhóm không xem được của nhau. Số kg đi kèm tiến độ; ảnh cơ thể lọc bằng `BLDuocXemAnhCoThe`, ảnh không được xem chỉ đếm. Lịch sử
không chọn học viên thì người quản lý thấy cả nhóm, người khác chỉ thấy của mình. Một lần ghi dính hai tệp (hai lần sửa đồng
thời) thì người khác chủ ảnh không được liệt kê ảnh của lần đó.

Hoạt động gần đây (`HoatDongLoTrinhService`): chỉ người quản lý lộ trình, người khác nhận 403. Chỉ chứa tên người và tên nhiệm vụ, không có ảnh, ghi chú, nhận xét hay số đo.

Ảnh cơ thể và ảnh cân nặng (`ChiSoFileTruyCapPolicy`, `BLDuocXemAnhCoThe`): chủ ảnh luôn xem được; người quản lý lộ trình
chỉ xem ảnh để `cho_pt`, kể cả sau khi đóng (adr.md, N74, N75) và sau khi học viên thôi tham gia. Khi người dùng bật `cong_khai_chi_so`, cân nặng ghi trong lộ trình cũng hiện theo hồ sơ vì đó là cân nặng hiện tại của họ (adr.md, N74); không bật thì không lộ. Ảnh cân nặng có chế độ xem như ảnh cơ thể (mặc định `rieng_tu`, chọn `cho_pt`, đổi được về sau). Ghi số đo chỉ cho thành viên
đang tham gia lộ trình còn chạy (`BLKiemTraDangThamGia`, dùng chung với check-in); đổi chế độ xem chỉ cho chủ ảnh, người khác
nhận 404.

## 5. Thêm một endpoint có quyền

1. Policy chung cho chức năng, đặt trên action: `[Authorize(Policy = AppPolicies.RequireVerifiedPt)]`.
2. Trong hàm BL, kiểm tra quyền trên đúng bản ghi **trước khi** đọc hay ghi dữ liệu nhạy cảm.
3. Viết test ở BL (`TruyCapServiceTests`) và HTTP (`PhanQuyenTests`), gồm cả ca dùng id của người khác (IDOR).

Nghiệp vụ nhiều bước: xem [huong-dan-them-api-nghiep-vu.md](huong-dan-them-api-nghiep-vu.md).

## 6. Endpoint cho client

`GET /api/v1/{web|mob}/auth/quyen-han` (cần đăng nhập) trả quyền theo hồ sơ ở thời điểm gọi, để app hiện hoặc ẩn chức năng:

```json
{
  "da_thiet_lap_ho_so": true,
  "loai_nguoi_dung": "ca_hai",
  "trang_thai_xac_minh": "da_xac_minh",
  "la_pt": true,
  "la_pt_da_xac_minh": true,
  "nang_luc": ["quan_ly_hoc_vien"]
}
```

`vai_tro` lấy ở `GET /auth/me`. App nên gọi lại endpoint này khi PT được duyệt, bị khóa hay bị gỡ xác minh.

## 7. Đã chốt (12/11) và còn thiếu

Đã chốt:

- Không có bảng role hay permission động trong V1: Base đã có `Admin` và `User`.
- Chưa thiết lập hồ sơ nghĩa là chưa có dòng `ho_so_nguoi_dung`, không thêm giá trị `chua_thiet_lap`.

Chưa làm:

- Quyền đọc file riêng tư trên S3 (`tep_tin`) theo đối tượng đích.
- Chặn tài khoản (`chan_tai_khoan`) trong chat, theo dõi, bình luận.
- Truy cập dữ liệu riêng của học viên bởi Admin với ghi lịch sử.
