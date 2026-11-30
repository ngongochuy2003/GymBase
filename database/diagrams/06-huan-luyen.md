# 06. Lộ trình và sức khỏe

Lộ trình (ăn và tập), lịch nhiệm vụ, thành viên, check-in, lịch sử chỉnh sửa và chỉ số cơ thể. Lý do của từng cột và quy tắc
do service giữ ở [12-thay-doi-schema.md](12-thay-doi-schema.md) phần B. Đã có migration `ChuyenSangLoTrinh`, chưa có service
hay API.

```mermaid
erDiagram
    tai_khoan |o--o{ lo_trinh : "PT phụ trách"
    tai_khoan ||--o{ lo_trinh : "tạo"
    danh_muc |o--o{ lo_trinh : "mục tiêu"
    tep_tin |o--o{ lo_trinh : "ảnh bìa"
    lo_trinh ||--o{ lich_nhiem_vu : "có lịch"
    lo_trinh ||--o{ lo_trinh_thanh_vien : "gồm"
    tai_khoan ||--o{ lo_trinh_thanh_vien : "tham gia"
    tai_khoan ||--o| lo_trinh_nhap : "đang soạn"
    lo_trinh_thanh_vien |o--o{ nhat_ky_hoat_dong : "check-in"
    lich_nhiem_vu |o--o{ nhat_ky_hoat_dong : "căn cứ"
    tai_khoan ||--o{ nhat_ky_hoat_dong : "học viên"
    tai_khoan |o--o{ nhat_ky_hoat_dong : "người đánh giá"
    lo_trinh_thanh_vien |o--o{ chi_so_co_the : "cân nặng, ảnh"
    lich_nhiem_vu |o--o{ chi_so_co_the : "theo lịch"
    tai_khoan ||--o{ chi_so_co_the : "học viên, người nhập"
    tai_khoan ||--o{ lich_su_chinh_sua : "người thực hiện"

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
    lo_trinh_nhap {
        guid Id PK "bảng mới"
        guid nguoi_tao_id FK, UK
        json du_lieu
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
    lich_su_chinh_sua {
        guid Id PK
        string loai_doi_tuong "nhat_ky_hoat_dong, lo_trinh, lich_nhiem_vu, bao_cao_vi_pham"
        guid doi_tuong_id "đa hình, không có FK"
        string hanh_dong "tao, cap_nhat, danh_gia, xac_nhan, xu_ly_khieu_nai, xu_ly_bao_cao, huy, ket_thuc"
        guid nguoi_thuc_hien_id FK
        json du_lieu_truoc
        json du_lieu_sau
        datetime ngay_thuc_hien
    }
```

## Gói và hạn mức

Có migration `ThemGoiDichVu`, seed sẵn gói `free` không giới hạn. Chưa có code đọc gói hay kiểm hạn mức.

```mermaid
erDiagram
    goi_dich_vu ||--o{ tai_khoan_goi : "được dùng"
    tai_khoan ||--o{ tai_khoan_goi : "đăng ký"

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
```

## Vòng đời nhật ký

```mermaid
stateDiagram-v2
    [*] --> nhap
    nhap --> cho_kiem_tra : học viên nộp
    cho_kiem_tra --> dat : PT đánh giá đạt
    cho_kiem_tra --> can_dieu_chinh : PT yêu cầu sửa
    can_dieu_chinh --> cho_kiem_tra : học viên sửa và gửi lại
    dat --> hoan_thanh
```

Lộ trình không có PT thì gửi check-in là `dat` luôn. Chưa chốt khi nào nhật ký chuyển từ `dat` sang `hoan_thanh`.
Mỗi lần sửa hoặc đánh giá lại đều ghi vào `lich_su_chinh_sua`.

## Luồng check-in bữa ăn

```mermaid
sequenceDiagram
    participant A as App
    participant HV as Học viên
    participant B as Backend
    participant PT as PT
    A-->>HV: Nhắc theo lich_nhiem_vu (đặt lịch trên máy)
    HV->>B: Nộp nhat_ky_hoat_dong (an_uong) kèm ảnh tep_tin
    B->>B: trang_thai = cho_kiem_tra
    PT->>B: Đánh giá dat hoặc can_dieu_chinh
    B->>B: Ghi lich_su_chinh_sua
    B-->>HV: Thông báo kết quả
```

## Ghi chú

- Ảnh bữa ăn gắn qua `tep_tin` (`loai_doi_tuong = nhat_ky_hoat_dong`), không có bảng `anh_bua_an`.
- `lo_trinh.phien_ban` tăng khi sửa nội dung đã áp dụng. Nhật ký lưu snapshot nên lịch đổi không làm thay đổi nhật ký cũ.
- `nhat_ky_hoat_dong` có hai số phiên bản: `phien_ban_ke_hoach` là phiên bản của lịch lúc nộp, `phien_ban` là số lần học
  viên sửa check-in.
- Sửa lịch thì đóng dòng `lich_nhiem_vu` cũ (`hieu_luc_den`) và tạo dòng mới, không ghi đè.
- Bảng chỉ thêm (`lich_su_chinh_sua`, `chi_so_co_the`) kế thừa `BaseEntity`; các bảng còn lại kế thừa
  `BaseAuditableEntity`.
- Unique: `nhat_ky_hoat_dong(lo_trinh_thanh_vien_id, lich_nhiem_vu_id, ngay_hoat_dong)`, `lo_trinh_nhap(nguoi_tao_id)`,
  `lo_trinh_thanh_vien(cap_thanh_vien_dang_mo)` (cột sinh, chỉ có khi `cho_chap_nhan` hoặc `tham_gia`).
