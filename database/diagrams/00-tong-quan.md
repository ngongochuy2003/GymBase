# Sơ đồ tổng quan database V1

Nguồn: `Tài liệu dự án/GymBase_V1_Thiet_ke_Database_21_bang.docx` (21 bảng nghiệp vụ) cộng 4 bảng nền
của Base. Tài liệu này là bản vẽ đề xuất, **chưa có migration nào cho 21 bảng nghiệp vụ**.

## 1. Các nhóm bảng

Mũi tên cho biết nhóm nào tham chiếu tới nhóm nào. Mọi nhóm đều tham chiếu `tai_khoan` nên không vẽ
mũi tên đó để sơ đồ đỡ rối.

```mermaid
flowchart LR
    subgraph Base["Base (đã có)"]
        tai_khoan
        phien_dang_nhap
        dang_nhap_ngoai
        system_log
    end
    subgraph Profile["01 Hồ sơ"]
        ho_so_nguoi_dung
        ho_so_pt
        chung_chi_pt
    end
    subgraph Media["02 File"]
        tep_tin
    end
    subgraph Social["03 Mạng xã hội"]
        bai_viet
        tuong_tac_bai_viet
        theo_doi
        ket_ban
    end
    subgraph Chat["05 Nhắn tin"]
        cuoc_tro_chuyen
        thanh_vien_cuoc_tro_chuyen
        tin_nhan
    end
    subgraph Coaching["06 Lộ trình"]
        lo_trinh
        lich_nhiem_vu
        lo_trinh_thanh_vien
        lo_trinh_nhap
        goi_dich_vu
        tai_khoan_goi
        nhat_ky_hoat_dong
        lich_su_chinh_sua
        chi_so_co_the
    end
    subgraph Notify["08 Thông báo"]
        thiet_bi
        thong_bao
    end
    subgraph Safety["09 An toàn"]
        bao_cao_vi_pham
        chan_tai_khoan
    end
    subgraph Category["Danh mục (DI)"]
        danh_muc
    end

    ho_so_nguoi_dung --> tep_tin
    Base --> Notify
    Coaching --> Media
    Chat -.-> Media
    Social -.-> Media
    Notify -.-> Coaching
    Safety -.-> Social
    Safety -.-> Chat
```

Đường nét đứt là liên kết đa hình (không có khóa ngoại thật), xem [10-lien-ket-da-hinh.md](10-lien-ket-da-hinh.md).
`Base --> Notify` là `phien_dang_nhap.thiet_bi_id` trỏ tới `thiet_bi`, nên `thiet_bi` phải tạo trước khi
thêm cột này. `danh_muc` không có khóa ngoại tới bảng khác (chỉ tự tham chiếu để dựng cây), xem
[11-danh-muc.md](11-danh-muc.md).

## 2. Quan hệ giữa các bảng

Chỉ vẽ khóa ngoại thật. Cột chi tiết nằm ở các sơ đồ con. `tai_khoan` là bảng tài khoản của Base. Entity đã đổi
tên từ `nguoi_dung`, nhưng migration hiện có chưa đổi theo.

```mermaid
erDiagram
    tai_khoan ||--o{ phien_dang_nhap : "đăng nhập trên"
    tai_khoan ||--o{ dang_nhap_ngoai : "liên kết Google"
    tai_khoan ||--o| ho_so_nguoi_dung : "có hồ sơ"
    tai_khoan ||--o{ tep_tin : "tải lên"
    tep_tin |o--o{ ho_so_nguoi_dung : "ảnh đại diện"
    tai_khoan |o--o{ ho_so_nguoi_dung : "xác minh PT"
    thiet_bi |o--o{ phien_dang_nhap : "đăng nhập từ"
    tai_khoan ||--o{ bai_viet : "tác giả"
    bai_viet ||--o{ tuong_tac_bai_viet : "có"
    tai_khoan ||--o{ tuong_tac_bai_viet : "thực hiện"
    tuong_tac_bai_viet |o--o{ tuong_tac_bai_viet : "trả lời"
    tai_khoan ||--o{ theo_doi : "người theo dõi"
    tai_khoan ||--o{ theo_doi : "được theo dõi"
    cuoc_tro_chuyen ||--o{ thanh_vien_cuoc_tro_chuyen : "gồm"
    tai_khoan ||--o{ thanh_vien_cuoc_tro_chuyen : "tham gia"
    cuoc_tro_chuyen ||--o{ tin_nhan : "chứa"
    tai_khoan ||--o{ tin_nhan : "gửi"
    tin_nhan |o--o{ tin_nhan : "trả lời"
    tai_khoan |o--o{ lo_trinh : "PT phụ trách"
    tai_khoan ||--o{ lo_trinh : "người tạo"
    lo_trinh ||--o{ lich_nhiem_vu : "có lịch"
    lo_trinh ||--o{ lo_trinh_thanh_vien : "gồm"
    tai_khoan ||--o{ lo_trinh_thanh_vien : "tham gia"
    tai_khoan ||--o| lo_trinh_nhap : "đang soạn"
    goi_dich_vu ||--o{ tai_khoan_goi : "được dùng"
    tai_khoan ||--o{ tai_khoan_goi : "đăng ký"
    lo_trinh_thanh_vien |o--o{ nhat_ky_hoat_dong : "check-in"
    lich_nhiem_vu |o--o{ nhat_ky_hoat_dong : "căn cứ"
    lo_trinh_thanh_vien |o--o{ chi_so_co_the : "số đo"
    tai_khoan ||--o{ nhat_ky_hoat_dong : "học viên"
    tai_khoan |o--o{ nhat_ky_hoat_dong : "người đánh giá"
    tai_khoan ||--o{ lich_su_chinh_sua : "người thực hiện"
    tai_khoan ||--o{ chi_so_co_the : "học viên"
    tai_khoan ||--o{ chi_so_co_the : "người nhập"
    tai_khoan ||--o{ thiet_bi : "dùng"
    tai_khoan ||--o{ thong_bao : "nhận"
    tai_khoan ||--o{ bao_cao_vi_pham : "báo cáo"
    tai_khoan |o--o{ bao_cao_vi_pham : "xử lý"
    tai_khoan ||--o{ chan_tai_khoan : "chặn"
    tai_khoan ||--o{ chan_tai_khoan : "bị chặn"
    system_log {
        guid Id PK
    }
```

`system_log` đứng riêng vì cột `nguoi_dung` của nó chỉ là chuỗi tên đăng nhập, không phải khóa ngoại.

## 3. Cách đọc

| Ký hiệu | Ý nghĩa |
| --- | --- |
| `\|\|--o{` | Một bên bắt buộc có, bên kia có 0 hoặc nhiều |
| `\|o--o{` | Cột khóa ngoại cho phép NULL |
| `\|\|--o\|` | Quan hệ 1–1 |
| `PK`, `FK`, `UK` | Khóa chính, khóa ngoại, unique |

Các sơ đồ con: [README.md](README.md).
