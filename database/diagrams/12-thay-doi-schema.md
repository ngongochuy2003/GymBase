# 12. Thay đổi schema: hồ sơ, kết nối, lộ trình

> **Ngày viết:** 27/11/2026 · **Cập nhật:** 30/11/2026 · **Trạng thái:** đã triển khai (phần A: migration `TachHoSoPtVaKetBan`; phần B: migration `ChuyenSangLoTrinh` và `ThemGoiDichVu`; chưa áp lên database đang dùng; chưa làm kiểm hạn mức và API cho các bảng, cột mới) · **Đối chiếu code:** 66e8bde (+ thay đổi chưa commit)


## Phần A. Hồ sơ người dùng và kết bạn

```mermaid
erDiagram
    tai_khoan ||--o| ho_so_nguoi_dung : "có hồ sơ"
    ho_so_nguoi_dung ||--o| ho_so_pt : "phần PT"
    ho_so_pt ||--o{ chung_chi_pt : "có chứng chỉ"
    tep_tin ||--o| chung_chi_pt : "tệp chứng chỉ"
    tep_tin |o--o{ ho_so_nguoi_dung : "ảnh đại diện, ảnh bìa"
    danh_muc |o--o{ ho_so_nguoi_dung : "mục tiêu, trình độ, khu vực"
    tai_khoan |o--o{ ho_so_pt : "Admin xác minh"
    tai_khoan ||--o{ ket_ban : "gửi"
    tai_khoan ||--o{ ket_ban : "nhận"
    tai_khoan |o--o{ cuoc_tro_chuyen : "khởi tạo"
```

### 1. Thay đổi Bảng hồ sơ người dùng

Tách dữ liệu trong bảng `ho_so_nguoi_dung` đang có 23 cột và sắp thêm 8 cột nữa thành 1 bảng hồ sơ danh riêng cho PT `ho_so_pt` có quan hệ 1-1 với `ho_so_nguoi_dung`.
Sau thay đổi: `ho_so_nguoi_dung` 21 cột, `ho_so_pt` 12 cột.

#### 1.1. Thay đổi bảng `ho_so_nguoi_dung`

**Các cột thay đổi, xóa, chuyển đi**

| Hiện tại | Đổi thành | Lý do |
| --- | --- | --- |
| `muc_tieu_tap_luyen` `longtext` | `muc_tieu_tap_luyen_id` `varchar(36)`, FK `danh_muc` | Đang lưu mã dạng chữ, DB không chặn mã sai; `longtext` thừa so với một mã |
| `trinh_do_tap` `varchar(50)` | `trinh_do_tap_id`, FK `danh_muc` | Như trên |
| `khu_vuc_hoat_dong` `varchar(255)` | `khu_vuc_hoat_dong_id`, FK `danh_muc` | Một cột đủ: lưu ID phường/xã nếu có chọn, không thì ID tỉnh/thành. Tỉnh của một phường lấy qua `danh_muc_cap_tren_id` |
| `vi_do`, `kinh_do` và hai `CHECK` | Xóa | Không nghiệp vụ nào ghi hay đọc; tìm PT theo khu vực hành chính |
| `ban_kinh_phuc_vu_km` và `CHECK` | Xóa | Không có chỗ ghi; bỏ tọa độ thì bán kính không tính được |
| `chuyen_mon`, `so_nam_kinh_nghiem`, `trang_thai_xac_minh`, `ngay_xac_minh`, `nguoi_xac_minh_id`, `ly_do_tu_choi` | Chuyển sang `ho_so_pt` | Chỉ PT dùng; học viên để trống hết |

**Các cột thêm mới**

| Cột | Kiểu | Lý do |
| --- | --- | --- |
| `anh_bia_tep_tin_id` | FK `tep_tin`, null | Ảnh bìa trang cá nhân |
| `lien_ket` | `json`, null | Instagram, TikTok, website |
| `cong_khai_chi_so` | `tinyint(1)`, mặc định 0 | Chỉ số cơ thể và tiến độ mặc định ẩn |
| `ten_nguoi_dung` | `varchar(30)`, unique, null | Màn hồ sơ và danh sách kết nối hiện `@minhkhoi.fit`. `tai_khoan.ten_dang_nhap` không dùng thay được: đăng nhập bằng email, tài khoản Google để trống |
| `che_do_hien_thi` | enum, mặc định `cong_khai` | "Quyền riêng tư hồ sơ" ở màn chỉnh sửa |
| `cho_phep_ket_ban`, `cho_phep_theo_doi` | `tinyint(1)`, mặc định 1 | Hai công tắc ở màn chỉnh sửa |

Index: `(loai_nguoi_dung, khu_vuc_hoat_dong_id)`.

#### 1.2. Bảng `ho_so_pt`

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `ho_so_id` | PK, FK `ho_so_nguoi_dung` | 1-1; chỉ có dòng khi tài khoản từng chọn `pt` hoặc `ca_hai` |
| `chuyen_mon` | `json`, null | Mảng **mã** danh mục `chuyen_mon_pt`, giữ như hiện tại |
| `so_nam_kinh_nghiem` | `smallint`, null, `CHECK >= 0` | |
| `hinh_thuc_huan_luyen` | enum, null | `online`, `offline`, `ca_hai` |
| `trang_thai_xac_minh` | enum |  |
| `ngay_xac_minh`, `nguoi_xac_minh_id`, `ly_do_tu_choi` | | Như hiện tại |

### 2. Bảng mới

#### 2.1. `ho_so_pt`

**Tác dụng:** giữ chuyên môn, kinh nghiệm, hình thức dạy và việc xác minh PT; học viên không phải mang các cột để trống.

**Liên kết:**

- `ho_so_id` vừa là khóa chính vừa là FK tới `ho_so_nguoi_dung.tai_khoan_id` (khóa chính của bảng đó), nên giá trị của nó chính là ID tài khoản.
- `nguoi_xac_minh_id` FK `tai_khoan` (Admin).
- Tìm PT: ghép với `ho_so_nguoi_dung` để lọc khu vực, đọc `chuyen_mon`, kinh nghiệm và trạng thái ở bảng này.

Danh sách cột ở mục 1.2.

#### 2.2. `chung_chi_pt`

**Tác dụng:** một PT có nhiều chứng chỉ, mỗi cái có tên, đơn vị cấp, năm và tệp riêng (màn Chỉnh sửa trang cá nhân). Hiện chỉ gắn được một PDF và ko có được các thông tin này.

| Cột | Kiểu | Null | Ghi chú |
| --- | --- | --- | --- |
| `Id` | `varchar(36)` | không | Khóa chính |
| `ho_so_id` | `varchar(36)` | không | FK `ho_so_pt` |
| `ten` | `varchar(160)` | không | Tên chứng chỉ |
| `don_vi_cap` | `varchar(160)` | có | Nơi cấp |
| `nam_cap` | `smallint` | có | Năm cấp |
| `tep_tin_id` | `varchar(36)` | không | FK `tep_tin`, unique: một tệp chỉ thuộc một chứng chỉ |
| `thu_tu` | `int` | không | Thứ tự hiển thị |
| Bốn cột audit | | | |

Index: `(ho_so_id, thu_tu)`. FK `RESTRICT`.


#### 2.3. `ket_ban`

**Tác dụng:** lưu lời mời kết bạn và quan hệ bạn bè. Khác `theo_doi` (một chiều, không cần đồng ý).

| Cột | Kiểu | Null | Ghi chú |
| --- | --- | --- | --- |
| `Id` | `varchar(36)` | không | Khóa chính |
| `nguoi_gui_id` | `varchar(36)` | không | FK `tai_khoan` |
| `nguoi_nhan_id` | `varchar(36)` | không | FK `tai_khoan` |
| `trang_thai` | `varchar(20)` | không | `cho_phan_hoi`, `da_chap_nhan`, `tu_choi`, `da_huy` (người gửi rút lời mời), `da_huy_ket_ban` |
| `ngay_gui` | `datetime(6)` | không | UTC |
| `ngay_phan_hoi` | `datetime(6)` | có | Lúc chấp nhận hoặc từ chối |
| `ngay_huy_ket_ban` | `datetime(6)` | có | Lúc hủy kết bạn |
| `cap_dang_mo` | cột sinh, `varchar(73)` | có | Cặp ID đã sắp thứ tự, chỉ có khi `cho_phan_hoi` hoặc `da_chap_nhan`; unique |

Ràng buộc: `CHECK (nguoi_gui_id <> nguoi_nhan_id)`. Index: `(nguoi_gui_id, trang_thai)`, `(nguoi_nhan_id, trang_thai)`.
Nhờ `cap_dang_mo`, hai người không thể có hai lời mời hay hai quan hệ cùng hiệu lực, kể cả gửi ngược chiều nhau.

### 3. Bảng đã có cần sửa

#### 3.1. `cuoc_tro_chuyen`: tin nhắn chờ

Hiện bảng chỉ biết hội thoại 1-1 hay nhóm, không phân biệt được hội thoại đã được người nhận chấp nhận hay chưa.

| Cột thêm | Kiểu | Null | Ghi chú |
| --- | --- | --- | --- |
| `trang_thai_hoi_thoai` | `varchar(20)`, mặc định `da_chap_nhan` | không | `dang_cho` (tin nhắn chờ), `da_chap_nhan`, `tu_choi` |
| `nguoi_khoi_tao_id` | `varchar(36)`, FK `tai_khoan`, `RESTRICT` | có | Người gửi tin chờ đầu tiên; chỉ người còn lại được chấp nhận hoặc từ chối |
| `ngay_chap_nhan` | `datetime(6)` | có | Lúc chấp nhận tin nhắn chờ, UTC |

Quy tắc do service kiểm tra, để người lạ không làm phiền được người nhận:

- Hai người đã là bạn thì hội thoại vào thẳng `da_chap_nhan`.
- Chưa là bạn thì vào `dang_cho`: người gửi chỉ được gửi **một tin văn bản**, chưa gửi ảnh, video hay gọi điện.
- Đã `da_chap_nhan` thì vẫn nhắn trực tiếp được, kể cả sau khi hủy kết bạn.

### 4. Sơ đồ tóm tắt

Các bảng của phần A sau khi thay đổi. `ho_so_nguoi_dung`, `ho_so_pt`, `chung_chi_pt`, `ket_ban` liệt kê đủ cột; `cuoc_tro_chuyen` chỉ ghi khóa và cột thêm; `tai_khoan`, `tep_tin`, `danh_muc` chỉ để thể hiện liên kết.

```mermaid
erDiagram
    tai_khoan ||--o| ho_so_nguoi_dung : "có hồ sơ"
    ho_so_nguoi_dung ||--o| ho_so_pt : "phần PT"
    ho_so_pt ||--o{ chung_chi_pt : "có chứng chỉ"
    tep_tin ||--o| chung_chi_pt : "tệp chứng chỉ"
    tep_tin |o--o{ ho_so_nguoi_dung : "ảnh đại diện, ảnh bìa"
    danh_muc |o--o{ ho_so_nguoi_dung : "mục tiêu, trình độ, khu vực"
    tai_khoan |o--o{ ho_so_pt : "Admin xác minh"
    tai_khoan ||--o{ ket_ban : "gửi"
    tai_khoan ||--o{ ket_ban : "nhận"
    tai_khoan |o--o{ cuoc_tro_chuyen : "khởi tạo"

    ho_so_nguoi_dung {
        guid tai_khoan_id PK, FK
        string loai_nguoi_dung "hoc_vien, pt, ca_hai"
        string ten_hien_thi
        string ten_nguoi_dung UK "mới, NULL được"
        text gioi_thieu
        date ngay_sinh
        string gioi_tinh
        guid anh_dai_dien_tep_tin_id FK
        guid anh_bia_tep_tin_id FK "mới"
        guid muc_tieu_tap_luyen_id FK "đổi sang FK danh_muc"
        guid trinh_do_tap_id FK "đổi sang FK danh_muc"
        guid khu_vuc_hoat_dong_id FK "đổi sang FK danh_muc"
        json lien_ket "mới"
        bool cong_khai_chi_so "mới, mặc định 0"
        string che_do_hien_thi "mới, mặc định cong_khai"
        bool cho_phep_ket_ban "mới, mặc định 1"
        bool cho_phep_theo_doi "mới, mặc định 1"
        datetime ngay_tao
        string nguoi_tao
        datetime ngay_chinh_sua
        string nguoi_chinh_sua
    }
    ho_so_pt {
        guid ho_so_id PK, FK "bảng mới"
        json chuyen_mon "mảng mã chuyen_mon_pt"
        smallint so_nam_kinh_nghiem
        string hinh_thuc_huan_luyen "online, offline, ca_hai"
        string trang_thai_xac_minh
        datetime ngay_xac_minh
        guid nguoi_xac_minh_id FK
        text ly_do_tu_choi
        datetime ngay_tao
        string nguoi_tao
        datetime ngay_chinh_sua
        string nguoi_chinh_sua
    }
    chung_chi_pt {
        guid Id PK "bảng mới"
        guid ho_so_id FK
        string ten
        string don_vi_cap
        smallint nam_cap
        guid tep_tin_id FK, UK
        int thu_tu
        datetime ngay_tao
        string nguoi_tao
        datetime ngay_chinh_sua
        string nguoi_chinh_sua
    }
    ket_ban {
        guid Id PK "bảng mới"
        guid nguoi_gui_id FK
        guid nguoi_nhan_id FK
        string trang_thai "cho_phan_hoi, da_chap_nhan, tu_choi, da_huy, da_huy_ket_ban"
        datetime ngay_gui
        datetime ngay_phan_hoi
        datetime ngay_huy_ket_ban
        string cap_dang_mo UK "cột sinh"
    }
    cuoc_tro_chuyen {
        guid Id PK
        string trang_thai_hoi_thoai "mới: dang_cho, da_chap_nhan, tu_choi"
        guid nguoi_khoi_tao_id FK "mới"
        datetime ngay_chap_nhan "mới"
    }
    tai_khoan {
        guid Id PK
    }
    tep_tin {
        guid Id PK
    }
    danh_muc {
        guid Id PK
    }
```

## Phần B. Lộ trình


### 1. Hiện trạng database đang đáp ứng được đến đâu

Các bảng hiện trạng ghi tên đang có trong database: `ke_hoach` sẽ đổi thành `lo_trinh`, `muc_ke_hoach` thành `lich_nhiem_vu`.

**Đáp ứng** là đủ bảng và cột (quy tắc vẫn phải viết ở service). **Một phần** là lưu được nhưng thiếu cột, giá trị hoặc còn gắn với bảng sẽ bỏ. **Chưa** là không có chỗ lưu.

**Đã đáp ứng**

| Yêu cầu | Đang dùng |
| --- | --- |
| Tên, ghi chú cho học viên, người tạo, ngày bắt đầu và kết thúc | `ke_hoach`: `ten_ke_hoach`, `mo_ta`, `nguoi_tao_id`, `ngay_bat_dau`, `ngay_ket_thuc` |
| Lịch theo thứ, giờ, múi giờ, nhắc trước| `muc_ke_hoach`: `cac_thu_trong_tuan`, `gio_du_kien`, `mui_gio`, `co_nhac`, `nhac_truoc_phut` |
| Bữa ăn (món, kcal, ảnh), buổi tập (bài, set, rep, link hướng dẫn) | `muc_ke_hoach.chi_tiet` (JSON); ảnh cần giá trị mới ở `tep_tin` |
| Gửi, duyệt, yêu cầu bổ sung, nhận xét | `nhat_ky_hoat_dong`: `trang_thai`, `nguoi_danh_gia_id`, `nhan_xet`, `ngay_danh_gia` |
| Giữ kế hoạch lúc check-in | `nhat_ky_hoat_dong.chi_tiet`, `phien_ban_ke_hoach` |
| Ảnh, ghi chú check-in; giờ làm thực tế | `tep_tin`, `noi_dung`, `thoi_gian_thuc_hien` |
| Lịch sử sửa | `lich_su_chinh_sua` |
| Số cân nặng theo thời gian | `chi_so_co_the` |
| Nhắc ăn, nhắc tập, chống gửi trùng | `thong_bao` |
| Xác minh PT, chặn tài khoản | `ho_so_nguoi_dung`, `chan_tai_khoan` |

**Mới đáp ứng một phần**

| Yêu cầu | Còn thiếu |
| --- | --- |
| Một lộ trình có cả ăn và tập | `ke_hoach.loai_ke_hoach` chỉ nhận một loại |
| Lộ trình có PT phụ trách | PT chỉ gắn gián tiếp qua `ket_noi_pt_id`, bảng sẽ bỏ |
| Học viên tự tạo lộ trình cho mình | `ket_noi_pt_id NOT NULL` nên không tạo được lộ trình không có PT |
| Trạng thái lộ trình | Chỉ có `ket_thuc`, không phân biệt hoàn thành và thất bại |
| Biết check-in, cân nặng thuộc lộ trình nào | Chỉ gắn `ket_noi_pt_id`; `chi_so_co_the` không biết thuộc lộ trình, mục lịch nào |
| PT được xem dữ liệu nào của học viên | Quyền đọc đang dựa vào `ket_noi_pt`, bảng sẽ bỏ |
| Kết quả đã ăn, bỏ bữa, đã tập... | Chỉ nhét được vào JSON, khó lọc |
| Chặn duyệt bản học viên vừa sửa | Chưa có số phiên bản của check-in |
| Mỗi nhiệm vụ một ngày một check-in | Chỉ có index thường, gửi hai lần vẫn tạo hai dòng |

#### Chưa đáp ứng

Database hiện tại **chưa có chỗ lưu** cho các yêu cầu sau.

| Yêu cầu | Người dùng cần làm được | Database đang thiếu |
| --- | --- | --- |
| Lộ trình nhóm và lời mời | PT mời nhiều học viên vào một lộ trình; mỗi người chấp nhận hoặc từ chối | Không có bảng thành viên. `ke_hoach` có một `ket_noi_pt_id`, tức chỉ một học viên, và không có trạng thái lời mời |
| Chỉ mời bạn bè | Danh sách chọn học viên chỉ gồm người đã kết bạn với PT | Chưa có bảng kết bạn trong database; `ket_ban` đã thiết kế ở phần A mục 2.3, chưa có migration. `theo_doi` là một chiều, không cần đồng ý |
| Mục tiêu và ảnh bìa | Chọn mục tiêu (tăng cơ, giảm mỡ...), chỉ số mục tiêu (cân nặng hoặc tỷ lệ mỡ) đầu và đích của từng người, ảnh bìa lộ trình | `ke_hoach` không có cột mục tiêu, chỉ số mục tiêu hay ảnh bìa |
| Đóng lộ trình trước hạn | PT đóng, chọn hoàn thành hoặc thất bại, bắt buộc nhập lý do | Không có cột lý do đóng, người đóng, thời điểm đóng |
| Lịch cân nặng và ảnh cơ thể | PT đặt số lần cân mỗi tuần và chu kỳ chụp ảnh, ví dụ 2 tuần một lần; app nhắc đúng ngày | `muc_ke_hoach.loai_muc` chỉ có `bua_an`, `buoi_tap`; không có cột chu kỳ theo tuần |
| Tuần sửa riêng | Tuần 1 là bản chung; PT sửa riêng một tuần, ví dụ tuần 3, mà không đổi tuần khác | `muc_ke_hoach` chỉ lặp theo thứ, tuần nào cũng giống nhau |
| Quyền xem ảnh cơ thể | Học viên chọn "chỉ mình tôi" hoặc cho PT xem | `chi_so_co_the` không có cột chế độ xem |
| Gắn ảnh cho lộ trình | Ảnh bìa, ảnh món ăn, ảnh minh họa bài tập, ảnh cơ thể | `tep_tin.loai_doi_tuong` chỉ có `bai_viet`, `tin_nhan`, `nhat_ky_hoat_dong`, `ho_so_nguoi_dung` |
| Thông báo của lộ trình | Báo khi được mời, khi có check-in mới; nhắc cân và chụp ảnh | `thong_bao.loai_thong_bao` chỉ có `nhac_an`, `nhac_tap`, `tin_nhan`, `danh_gia`, `ket_noi_pt` |
| Gói và hạn mức | Hiện chưa giới hạn, nhưng sau này giới hạn số lộ trình và độ dài theo gói | Không có bảng gói, không biết tài khoản đang dùng gói nào |


```mermaid
erDiagram
    tai_khoan |o--o{ lo_trinh : "PT phụ trách"
    tai_khoan ||--o{ lo_trinh : "tạo"
    danh_muc |o--o{ lo_trinh : "mục tiêu"
    tep_tin |o--o{ lo_trinh : "ảnh bìa"
    lo_trinh ||--o{ lich_nhiem_vu : "có lịch"
    lo_trinh ||--o{ lo_trinh_thanh_vien : "gồm"
    tai_khoan ||--o{ lo_trinh_thanh_vien : "tham gia"
    lo_trinh_thanh_vien |o--o{ nhat_ky_hoat_dong : "check-in"
    lich_nhiem_vu |o--o{ nhat_ky_hoat_dong : "căn cứ"
    lo_trinh_thanh_vien |o--o{ chi_so_co_the : "cân nặng, ảnh"
    lich_nhiem_vu |o--o{ chi_so_co_the : "theo lịch"
    tai_khoan ||--o| lo_trinh_nhap : "đang soạn"
    goi_dich_vu ||--o{ tai_khoan_goi : "được dùng"
    tai_khoan ||--o{ tai_khoan_goi : "đăng ký"
```

### 2. Bảng đã có cần sửa

#### 2.1. `lo_trinh` (tên cũ `ke_hoach`)

Một dòng là một lộ trình. Bảng cũ được thiết kế cho "kế hoạch ăn **hoặc** kế hoạch tập của một học viên trong một kết nối PT". Lộ trình trên app khác ở ba điểm: gồm cả ăn lẫn tập, có thể có nhiều học viên, và có thể không có PT. Vì vậy bảng phải đổi như sau.

**Đổi tên**

| Hiện tại | Đổi thành | Lý do |
| --- | --- | --- |
| Bảng `ke_hoach` | `lo_trinh` | App và người dùng gọi là "lộ trình"; tên bảng khác chữ trên màn hình dễ làm người đọc tưởng là hai thứ. Chưa có service hay API nào dùng bảng này nên đổi lúc này rẻ |
| Cột `ten_ke_hoach` | `ten_lo_trinh` | Theo tên bảng |
| `ke_hoach_id` ở `lich_nhiem_vu` | `lo_trinh_id` | Theo tên bảng |

**Xóa cột**

| Cột | Lý do |
| --- | --- |
| `ket_noi_pt_id` | Cột này buộc mỗi lộ trình thuộc đúng một học viên và phải có PT, nên không làm được lộ trình nhóm hay lộ trình tự tạo. Học viên chuyển sang `lo_trinh_thanh_vien`, PT chuyển sang `pt_id`; bảng `ket_noi_pt` cũng sẽ xóa |
| `loai_ke_hoach` | Chỉ chọn được ăn hoặc tập, trong khi một lộ trình có cả hai. Loại của từng nhiệm vụ đã nằm ở `lich_nhiem_vu.loai_nhiem_vu` |

**Thêm cột**

| Cột | Lý do |
| --- | --- |
| `pt_id`, FK `tai_khoan`, null | Cần biết ai phụ trách để duyệt check-in và cấp quyền xem dữ liệu học viên. Để null cho lộ trình học viên tự tạo. `nguoi_tao_id` vẫn giữ vì người tạo có thể là học viên |
| `loai_lo_trinh` (`don`, `nhom`) | Màn hình xử lý hai loại khác nhau. Không đếm thành viên để suy ra được: lộ trình nhóm mời ba người mà hai người từ chối thì vẫn là nhóm |
| `muc_tieu_id`, FK `danh_muc`, null | Hiển thị và lọc theo mục tiêu (tăng cơ, giảm mỡ...); dùng danh mục để không lưu mã gõ tay |
| `anh_bia_tep_tin_id`, FK `tep_tin`, null | Thẻ và màn chi tiết lộ trình có ảnh bìa |
| `ly_do_dong`, null | PT đóng lộ trình sớm phải nhập lý do, và học viên cần xem được vì sao lộ trình kết thúc |
| `nguoi_dong_id`, FK `tai_khoan`, null | Biết ai đã đóng khi có thắc mắc hoặc khiếu nại |
| `ngay_dong`, null | Ngày đóng thực tế có thể sớm hơn `ngay_ket_thuc` đã đặt. `ngay_chinh_sua` không dùng thay được vì đổi ở mọi lần sửa |

**Đổi giá trị cột `trang_thai`**

| Hiện tại | Đổi thành | Lý do |
| --- | --- | --- |
| `ket_thuc` | `hoan_thanh`, `that_bai` | PT cần lọc và thống kê lộ trình đạt và không đạt, một giá trị chung không phân biệt được |
| `dang_ap_dung` | `dang_hoat_dong` | Mobile đang dùng tên này; hai bên khác tên thì app lọc ra danh sách rỗng mà không báo lỗi |
| `nhap` | Bỏ | Nháp lưu ở `lo_trinh_nhap` (mục 3.2), nên mọi dòng trong bảng này đều là lộ trình thật |

**Index:** index hiện tại `(ket_noi_pt_id, loai_ke_hoach, trang_thai)` dùng hai cột sẽ xóa, thay bằng `(pt_id, trang_thai)` cho danh sách lộ trình PT đang quản lý.

#### 2.2. `lich_nhiem_vu` (tên cũ `muc_ke_hoach`)

Mỗi dòng là lịch lặp của **một** nhiệm vụ: một bữa ăn, một buổi tập, lịch cân nặng hoặc lịch chụp ảnh. Một lộ trình có nhiều dòng. Bảng cũ chỉ có bữa ăn và buổi tập, lặp giống nhau mọi tuần và sửa thì ghi đè.

**Đổi tên**

| Hiện tại | Đổi thành | Lý do |
| --- | --- | --- |
| Bảng `muc_ke_hoach` | `lich_nhiem_vu` | Tên cũ dễ hiểu nhầm là một dòng chứa cả kế hoạch, trong khi mỗi dòng chỉ là lịch của một nhiệm vụ |
| `muc_ke_hoach_id` ở `nhat_ky_hoat_dong` | `lich_nhiem_vu_id` | Theo tên bảng |
| Cột `loai_muc` | `loai_nhiem_vu` | Khớp tên bảng và kiểu mobile đang dùng; ràng buộc `CHECK` tạo lại trong cùng migration |

**Thêm cột và giá trị**

| Thay đổi | Lý do |
| --- | --- |
| `loai_nhiem_vu` thêm `can_nang`, `anh_co_the` | PT đặt lịch cân và chụp ảnh cho học viên. Coi đó là nhiệm vụ như ăn và tập thì dùng chung được cách lặp, nhắc giờ và danh sách việc trong ngày |
| `chu_ky_tuan`, mặc định 1 | Ảnh cơ thể thường chụp cách tuần; lặp theo thứ không diễn tả được "2 tuần một lần" |
| `tuan`, null | PT cần sửa riêng từng tuần, ví dụ tăng khối lượng ở tuần 3 |
| `hieu_luc_tu` `date`, bắt buộc | Biết dòng này áp dụng từ ngày nào. Lộ trình mới thì lấy ngày bắt đầu lộ trình |
| `hieu_luc_den` `date`, null | Đóng một dòng cũ mà không xóa nó; null là còn dùng |


#### 2.3. `nhat_ky_hoat_dong`

Mỗi dòng là một lần check-in. Check-in phải biết của ai trong lộ trình nào, kết quả ra sao, và PT đang xem đúng bản mới nhất hay không.

| Thay đổi | Lý do |
| --- | --- |
| Thêm `lo_trinh_thanh_vien_id` | Lộ trình nhóm có nhiều người cùng một lịch; check-in và tiến độ phải tính riêng từng người |
| Xóa `ket_noi_pt_id`, `buoi_tap_id` | Hai bảng được trỏ tới sẽ xóa |
| Thêm `ket_qua` (`da_an`, `bo_bua`, `da_tap`, `tap_mot_phan`, `nghi_tap`) | Học viên lọc lịch sử theo kết quả; để trong JSON thì khó lọc và database không chặn được giá trị sai |
| Thêm `phien_ban` | Học viên có thể sửa check-in đúng lúc PT đang xem. So số phiên bản thì chặn được việc duyệt nhầm bản cũ. Khác `phien_ban_ke_hoach`, là phiên bản của lịch |
| Unique `(lo_trinh_thanh_vien_id, lich_nhiem_vu_id, ngay_hoat_dong)` | Mạng chậm, bấm gửi hai lần cũng chỉ tạo một check-in cho một nhiệm vụ trong một ngày |

#### 2.4. `chi_so_co_the`

Bảng ghi cân nặng, chỉ số và ảnh cơ thể theo thời gian.

| Thay đổi | Lý do |
| --- | --- |
| Xóa `ket_noi_pt_id` | Bảng `ket_noi_pt` sẽ xóa |
| Thêm `lo_trinh_thanh_vien_id` | Biết số đo thuộc lộ trình nào để vẽ tiến độ và xét quyền xem của PT |
| Thêm `lich_nhiem_vu_id` | Biết lần ghi này hoàn thành nhiệm vụ cân hoặc chụp ảnh nào |
| Thêm `che_do_xem_anh` (`rieng_tu`, `cho_pt`), bắt buộc, mặc định `rieng_tu` | Ảnh cơ thể nhạy cảm; học viên phải tự quyết PT có được xem không |

Chưa quyết định: bảng này đang chỉ thêm dòng, nên khi học viên sửa số đã ghi thì thêm dòng mới hay cập nhật dòng cũ.

### 3. Bảng mới

| Bảng | Dùng để | Nối với |
| --- | --- | --- |
| `lo_trinh_thanh_vien` | Ai được mời, đang tham gia lộ trình nào | `lo_trinh`, `tai_khoan` |
| `lo_trinh_nhap` | Giữ form tạo lộ trình đang điền dở | `tai_khoan` |
| `goi_dich_vu` | Hạn mức của từng gói | |
| `tai_khoan_goi` | Tài khoản đang dùng gói nào | `tai_khoan`, `goi_dich_vu` |

#### 3.1. `lo_trinh_thanh_vien`

**Tác dụng:** mỗi dòng là một người trong một lộ trình, có trạng thái riêng. Lộ trình đơn có một dòng, lộ trình nhóm có nhiều dòng, nên màn hình và API không phải tách hai đường.
Check-in và tiến độ tính theo dòng này.

| Cột | Kiểu | Null | Ghi chú |
| --- | --- | --- | --- |
| `Id` | `varchar(36)` | không | Khóa chính |
| `lo_trinh_id` | `varchar(36)` | không | FK `lo_trinh` |
| `hoc_vien_id` | `varchar(36)` | không | FK `tai_khoan` |
| `trang_thai` | `varchar(20)` | không | `cho_chap_nhan`: đã mời, chờ trả lời<br>`tham_gia`: đã đồng ý, đang tham gia<br>`tu_choi`: từ chối lời mời<br>`da_huy`: lời mời bị rút trước khi trả lời<br>`da_ket_thuc`: lộ trình đóng khi đang tham gia; kết quả đọc ở `lo_trinh.trang_thai`<br>`cham_dut`: bị dừng, ví dụ do chặn |
| `pham_vi_chia_se` | `json` (mảng) | không | Nhóm dữ liệu học viên đồng ý cho xem; danh sách giá trị chưa có |
| `chi_so_muc_tieu` | `varchar(20)` | có | `can_nang`, `ty_le_mo`; mục tiêu số riêng từng người, đơn vị (kg, %) suy từ chỉ số |
| `gia_tri_bat_dau`, `gia_tri_muc_tieu` | `decimal(6,2)` | có | Không đặt mục tiêu số thì cả ba cột để null |
| `loi_nhan` | `text` | có | Lời nhắn khi mời |
| `ly_do_ket_thuc` | `text` | có | Từ chối, chấm dứt |
| `ngay_moi`, `ngay_phan_hoi`, `ngay_bat_dau`, `ngay_ket_thuc` | `datetime(6)` | có, trừ `ngay_moi` | UTC |
| `cap_thanh_vien_dang_mo` | cột sinh, `varchar(73)` | có | `lo_trinh_id` và `hoc_vien_id` khi còn mở; unique |
| Bốn cột audit | | | |

**Quy tắc cho lộ trình học viên tự tạo:**

- Là lộ trình học viên tạo cho chính mình: `pt_id` null, đúng một dòng thành viên là người tạo, không qua bước mời.
- Người tạo được sửa.
- Không có PT nào để duyệt, nên gửi check-in là duyệt luôn: `trang_thai = dat`, `nguoi_danh_gia_id` để null để phân biệt với bản PT duyệt.

#### 3.2. `lo_trinh_nhap`

**Tác dụng:** giữ form tạo lộ trình đang điền dở. Nháp chưa phải lộ trình nên học viên không thấy.

| Cột | Kiểu | Null | Ghi chú |
| --- | --- | --- | --- |
| `Id` | `varchar(36)` | không | Khóa chính |
| `nguoi_tao_id` | `varchar(36)` | không | FK `tai_khoan`, unique: mỗi người một nháp, để bấm "Tạo lộ trình" là mở lại đúng bản đang soạn |
| `du_lieu` | `json` | không | Cả form: thông tin chung, học viên đã chọn, chỉ số mục tiêu, lịch, dấu tuần nào đã sửa |
| Bốn cột audit | | | |

- **Lưu nháp:** ghi đè `du_lieu`, không kiểm đủ trường.
- **Tạo lộ trình:** service kiểm đủ dữ liệu, ghi vào các bảng thật, gửi lời mời rồi xóa nháp, trong cùng một transaction.
- **Bắt đầu lại:** nút trên form, xóa nháp đang có.
- Ảnh tải lên khi đang soạn: `tep_tin.loai_doi_tuong` thêm `lo_trinh_nhap`; tạo lộ trình thì chuyển sang đối tượng thật, bỏ nháp thì đánh dấu tệp `da_xoa`.

**Vì sao không dùng bảng cũ** (`ke_hoach` đã có `trang_thai = nhap`):

| Nếu lưu nháp vào bảng thật | Với bảng nháp riêng |
| --- | --- |
| Tên, ngày bắt đầu đang bắt buộc; phải cho phép trống, kéo theo lộ trình thật cũng mất ràng buộc đó | Bảng thật giữ nguyên ràng buộc |
| Học viên đã chọn phải nằm ở `lo_trinh_thanh_vien`, mà một dòng ở đó nghĩa là đã mời (`ngay_moi` bắt buộc) nên phải thêm trạng thái "chưa mời" | Danh sách đã chọn nằm trong `du_lieu` |
| Mọi truy vấn, đếm hạn mức, worker nhắc giờ phải nhớ loại nháp; quên một chỗ là học viên thấy hoặc bị nhắc từ lộ trình chưa tạo | Không truy vấn nào của lộ trình thật đụng tới nháp |
| Database không lưu tuần nào đã sửa, thoát ra mở lại là mất | Giữ được trong `du_lieu` |

Đánh đổi: database không kiểm được nội dung `du_lieu`, và form đổi cấu trúc thì app vẫn phải đọc được nháp cũ.

#### 3.3. Gói và hạn mức: `goi_dich_vu`, `tai_khoan_goi`

##### 3.3.1. `goi_dich_vu`: mỗi dòng là một gói.

| Cột | Kiểu | Null | Ghi chú |
| --- | --- | --- | --- |
| `Id` | `varchar(36)` | không | Khóa chính |
| `ma` | `varchar(20)` | không | Unique: `free`, `premium`. Code tìm gói theo mã này |
| `ten` | `varchar(100)` | không | Tên hiển thị |
| `so_lo_trinh_pt_toi_da` | `int` | có | Số lộ trình PT được giữ cùng lúc |
| `so_lo_trinh_tu_tao_toi_da` | `int` | có | Số lộ trình học viên được tự tạo, tính cả đời tài khoản |
| `so_tuan_tu_tao_toi_da` | `int` | có | Độ dài tối đa của một lộ trình tự tạo |
| Bốn cột audit | | | |

Ở ba cột hạn mức, **null là không giới hạn**; 0 là không được dùng. `CHECK` không âm.

**`tai_khoan_goi`:** mỗi dòng là một lần tài khoản được dùng một gói.

| Cột | Kiểu | Null | Ghi chú |
| --- | --- | --- | --- |
| `Id` | `varchar(36)` | không | Khóa chính |
| `tai_khoan_id` | `varchar(36)` | không | FK `tai_khoan`, `RESTRICT` |
| `goi_dich_vu_id` | `varchar(36)` | không | FK `goi_dich_vu`, `RESTRICT` |
| `ngay_bat_dau` | `datetime(6)` | không | UTC |
| `ngay_ket_thuc` | `datetime(6)` | có | UTC; null là không hết hạn. `CHECK` sau `ngay_bat_dau` |
| Bốn cột audit | | | |

Index: `(tai_khoan_id, ngay_ket_thuc)`.

### 4. Thay đổi kéo theo

| Bảng | Thay đổi | Lý do |
| --- | --- | --- |
| `thong_bao`, `cai_dat_thong_bao` | `loai_thong_bao` thêm `loi_moi_lo_trinh`, `check_in`, `nhac_can_nang`, `nhac_anh_co_the`, `cap_nhat_lo_trinh` | Lời mời, check-in mới, nhắc theo dõi, đóng hoặc sửa lộ trình; enum có `CHECK` nên cần migration |
| `thong_bao` loại `cap_nhat_lo_trinh` | Gửi cho thành viên đang tham gia khi PT đóng lộ trình (kèm lý do) hoặc sửa kế hoạch. Thông báo sửa kế hoạch gộp tối đa một lần mỗi lộ trình mỗi ngày bằng `ma_chong_trung`; thông báo đóng không gộp | Học viên cần biết để không làm theo lịch cũ. PT thường sửa nhiều chỗ liên tiếp, báo từng lần thì học viên sẽ tắt thông báo |
| `tep_tin` | `loai_doi_tuong` thêm `lo_trinh`, `lich_nhiem_vu`, `chi_so_co_the`, `lo_trinh_nhap` | Lưu ảnh bìa lộ trình, ảnh món và bài tập, ảnh cơ thể, ảnh tải lên khi đang soạn nháp |
| `lich_su_chinh_sua` | `loai_doi_tuong`: giá trị `ke_hoach` thành `lo_trinh`, `muc_ke_hoach` thành `lich_nhiem_vu` | Enum có `CHECK`, phải sửa trong cùng migration |
| `lich_su_chinh_sua`, `thong_bao` | `lich_su_chinh_sua.loai_doi_tuong` bỏ `buoi_tap`, `goi_pt_hoc_vien`; `thong_bao.loai_thong_bao` bỏ `ket_noi_pt` | Theo các bảng sẽ xóa (mục 5) |

Mục tiêu của lộ trình (`muc_tieu_id`) dùng danh mục, phần thêm giá trị nằm ở phần A mục 3.

### 5. Bảng sẽ xóa

**Không làm gói buổi PT:** PT và học viên chỉ làm việc qua lộ trình, nên các bảng phục vụ thuê PT và trừ buổi không còn chỗ dùng. Không viết thêm code và
không thêm khóa ngoại trỏ tới chúng; sẽ xóa cùng migration lộ trình.

| Bảng | Từng dùng để | Thay bằng |
| --- | --- | --- |
| `ket_noi_pt` | Quan hệ thuê PT, gốc phân quyền | `lo_trinh_thanh_vien` |
| `goi_pt_hoc_vien` | Gói số buổi đã mua | Không thay |
| `buoi_tap` | Buổi tập cụ thể, trừ gói, khiếu nại | Buổi tập của lộ trình là mục trong `lich_nhiem_vu`, check-in ở `nhat_ky_hoat_dong` |
| `bien_dong_so_buoi` | Sổ cộng trừ số buổi | Không thay |

### 6. Chưa đưa vào đợt này

Có trên thiết kế nhưng chưa đủ quy tắc để làm bảng:

- Chương trình tập mẫu ở tab Tập luyện; chủ đề, lượt xem, lưu bài ở tab Kiến thức.
- Giao dịch, thanh toán cho gói.
- Nhắn tin cả nhóm của lộ trình: chat hiện chỉ có 1-1, làm nhóm còn phải quyết ai được vào và xử lý người bị chặn. Khi làm thì hội thoại thêm `lo_trinh_id`; trước đó app ẩn nút nhắn nhóm hoặc chỉ cho nhắn riêng.
- Gửi thẻ lộ trình, check-in, cân nặng vào chat: ưu tiên sau phần lộ trình. Khi làm thì tin nhắn thêm cột trỏ tới đối tượng.

### 7. Sơ đồ tóm tắt

Các bảng lộ trình sau khi thay đổi. Bảng sẽ xóa (mục 5) không vẽ; `tai_khoan`, `danh_muc`, `tep_tin` chỉ để thể hiện liên kết.

```mermaid
erDiagram
    tai_khoan |o--o{ lo_trinh : "PT phụ trách"
    tai_khoan ||--o{ lo_trinh : "tạo"
    danh_muc |o--o{ lo_trinh : "mục tiêu"
    tep_tin |o--o{ lo_trinh : "ảnh bìa"
    lo_trinh ||--o{ lich_nhiem_vu : "có lịch"
    lo_trinh ||--o{ lo_trinh_thanh_vien : "gồm"
    tai_khoan ||--o{ lo_trinh_thanh_vien : "tham gia"
    lo_trinh_thanh_vien |o--o{ nhat_ky_hoat_dong : "check-in"
    lich_nhiem_vu |o--o{ nhat_ky_hoat_dong : "căn cứ"
    lo_trinh_thanh_vien |o--o{ chi_so_co_the : "cân nặng, ảnh"
    lich_nhiem_vu |o--o{ chi_so_co_the : "theo lịch"
    tai_khoan ||--o| lo_trinh_nhap : "đang soạn"
    goi_dich_vu ||--o{ tai_khoan_goi : "được dùng"
    tai_khoan ||--o{ tai_khoan_goi : "đăng ký"

    lo_trinh {
        guid Id PK
        guid pt_id FK "mới, NULL là tự tạo"
        guid nguoi_tao_id FK
        string loai_lo_trinh "mới: don, nhom"
        string ten_lo_trinh "đổi tên"
        text mo_ta
        guid muc_tieu_id FK "mới"
        guid anh_bia_tep_tin_id FK "mới"
        date ngay_bat_dau
        date ngay_ket_thuc
        int phien_ban
        string trang_thai "dang_hoat_dong, tam_dung, hoan_thanh, that_bai"
        text ly_do_dong "mới"
        guid nguoi_dong_id FK "mới"
        datetime ngay_dong "mới"
        datetime ngay_tao
        string nguoi_tao
        datetime ngay_chinh_sua
        string nguoi_chinh_sua
    }
    lich_nhiem_vu {
        guid Id PK
        guid lo_trinh_id FK "đổi tên"
        string loai_nhiem_vu "đổi tên: bua_an, buoi_tap, can_nang, anh_co_the"
        string tieu_de
        time gio_du_kien
        json cac_thu_trong_tuan
        string mui_gio
        json chi_tiet
        bool co_nhac
        int nhac_truoc_phut
        string trang_thai
        int tuan "mới, NULL với bữa ăn"
        int chu_ky_tuan "mới, mặc định 1"
        date hieu_luc_tu "mới"
        date hieu_luc_den "mới, NULL là còn dùng"
        datetime ngay_tao
        string nguoi_tao
        datetime ngay_chinh_sua
        string nguoi_chinh_sua
    }
    lo_trinh_thanh_vien {
        guid Id PK "bảng mới"
        guid lo_trinh_id FK
        guid hoc_vien_id FK
        string trang_thai "cho_chap_nhan, tham_gia, tu_choi, da_huy, da_ket_thuc, cham_dut"
        json pham_vi_chia_se
        string chi_so_muc_tieu "can_nang, ty_le_mo"
        decimal gia_tri_bat_dau
        decimal gia_tri_muc_tieu
        text loi_nhan
        text ly_do_ket_thuc
        datetime ngay_moi
        datetime ngay_phan_hoi
        datetime ngay_bat_dau
        datetime ngay_ket_thuc
        string cap_thanh_vien_dang_mo UK "cột sinh"
        datetime ngay_tao
        string nguoi_tao
        datetime ngay_chinh_sua
        string nguoi_chinh_sua
    }
    nhat_ky_hoat_dong {
        guid Id PK
        guid lo_trinh_thanh_vien_id FK "mới"
        guid lich_nhiem_vu_id FK "đổi tên"
        guid hoc_vien_id FK
        int phien_ban_ke_hoach
        string loai_hoat_dong
        date ngay_hoat_dong
        datetime thoi_gian_thuc_hien
        text noi_dung
        json chi_tiet "bản chụp"
        string trang_thai
        string ket_qua "mới"
        int phien_ban "mới"
        guid nguoi_danh_gia_id FK
        text nhan_xet
        datetime ngay_danh_gia
        datetime ngay_tao
        string nguoi_tao
        datetime ngay_chinh_sua
        string nguoi_chinh_sua
    }
    chi_so_co_the {
        guid Id PK
        guid hoc_vien_id FK
        guid lo_trinh_thanh_vien_id FK "mới"
        guid lich_nhiem_vu_id FK "mới"
        datetime ngay_do
        decimal can_nang_kg
        decimal chieu_cao_cm
        decimal ty_le_mo_pct
        text ghi_chu
        string che_do_xem_anh "mới: rieng_tu, cho_pt; mặc định rieng_tu"
        guid nguoi_nhap_id FK
        datetime ngay_tao
    }
    lo_trinh_nhap {
        guid Id PK "bảng mới"
        guid nguoi_tao_id FK, UK
        json du_lieu
        datetime ngay_tao
        string nguoi_tao
        datetime ngay_chinh_sua
        string nguoi_chinh_sua
    }
    goi_dich_vu {
        guid Id PK "bảng mới"
        string ma UK "free, premium"
        string ten
        int so_lo_trinh_pt_toi_da "NULL là không giới hạn"
        int so_lo_trinh_tu_tao_toi_da
        int so_tuan_tu_tao_toi_da
    }
    tai_khoan_goi {
        guid Id PK "bảng mới"
        guid tai_khoan_id FK
        guid goi_dich_vu_id FK
        datetime ngay_bat_dau
        datetime ngay_ket_thuc
    }
    tai_khoan {
        guid Id PK
    }
    danh_muc {
        guid Id PK
    }
    tep_tin {
        guid Id PK
    }
```
