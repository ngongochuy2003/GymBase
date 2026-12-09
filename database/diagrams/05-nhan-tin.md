# 05. Nhắn tin

Chat 1–1 và Nhóm chat của Lộ trình nhóm. Chat 1-1 không cần có kết nối PT, nên hai người nhắn được trước khi thuê.

```mermaid
erDiagram
    cuoc_tro_chuyen ||--o{ thanh_vien_cuoc_tro_chuyen : "gồm"
    tai_khoan ||--o{ thanh_vien_cuoc_tro_chuyen : "tham gia"
    lo_trinh |o--o| cuoc_tro_chuyen : "có Nhóm chat"
    cuoc_tro_chuyen ||--o{ tin_nhan : "chứa"
    tai_khoan ||--o{ tin_nhan : "gửi"
    tin_nhan |o--o{ tin_nhan : "trả lời"

    cuoc_tro_chuyen {
        guid Id PK
        string loai_cuoc_tro_chuyen "truc_tiep, nhom"
        string ma_hoi_thoai_doi UK "2 UUID đã sắp xếp, chống tạo trùng chat 1-1"
        string ten_nhom "tên Nhóm chat, NULL ở chat 1-1"
        guid lo_trinh_id FK UK "NULL; lộ trình sở hữu Nhóm chat"
        string trang_thai_hoi_thoai "dang_cho, da_chap_nhan, tu_choi"
        guid nguoi_khoi_tao_id FK "NULL"
        datetime ngay_chap_nhan
        bigint thu_tu_cuoi
        datetime ngay_tao
        datetime ngay_cap_nhat
    }
    thanh_vien_cuoc_tro_chuyen {
        guid cuoc_tro_chuyen_id PK, FK
        guid tai_khoan_id PK, FK
        datetime ngay_tham_gia
        datetime ngay_doc_den "mốc đã xem, dùng tính chưa đọc"
        datetime ngay_roi "NULL là còn trong hội thoại; rời hoặc bị đưa khỏi nhóm thì mất quyền xem, nhắn, nhận sự kiện và push"
        bigint thu_tu_vao "thu_tu_cuoi lúc vào; chỉ thấy tin có thu_tu lớn hơn, 0 ở chat 1-1 và với PT"
        bool tat_chuong "đã tắt chuông hội thoại: tin mới không tạo dòng push"
    }
    tin_nhan {
        guid Id PK
        guid cuoc_tro_chuyen_id FK
        guid nguoi_gui_id FK
        guid ma_tin_nhan_client "idempotency key từ client"
        string loai_tin_nhan "van_ban, tep_tin, hon_hop"
        text noi_dung
        guid tra_loi_tin_nhan_id FK
        bigint thu_tu
        bigint thu_tu_thay_doi
        datetime ngay_gui
        datetime ngay_xoa "NULL, lúc ẩn hoặc xóa theo nghiệp vụ; service lọc"
    }
    tai_khoan {
        guid Id PK
    }
    lo_trinh {
        guid Id PK
    }
```

## Ghi chú

- Tin nhắn chờ (`trang_thai_hoi_thoai = dang_cho`): quy tắc ở [12-thay-doi-schema.md](12-thay-doi-schema.md) phần A mục 3.1,
  chưa có service kiểm tra.
- File đính kèm tin nhắn gắn qua `tep_tin` (`loai_doi_tuong = tin_nhan`).
- `UNIQUE(nguoi_gui_id, ma_tin_nhan_client)` chống tin nhắn trùng khi mạng di động gửi lại.
- `ma_hoi_thoai_doi` có thể NULL (chat nhóm). MySQL cho phép nhiều NULL trong unique index nên không cần cột phụ.
- Nhóm chat: `loai_cuoc_tro_chuyen = nhom`, `lo_trinh_id` unique (mỗi lộ trình tối đa một nhóm, chat 1-1 để NULL). Thành viên đi theo
  `lo_trinh_thanh_vien`: PT vào lúc tạo nhóm; học viên vào khi nhận lời (`tham_gia`) với `thu_tu_vao = thu_tu_cuoi`; bị chấm dứt thì
  đặt `ngay_roi`. Học viên chưa trả lời lời mời chưa có dòng thành viên. Tối đa 50 người (PT và 49 học viên). Lộ trình đóng thì nhóm chỉ đọc
  (service đọc trạng thái lộ trình, không có cột riêng). Hai học viên chặn nhau vẫn ở chung nhóm.
- Người gửi phải là thành viên của cuộc trò chuyện và không bị chặn (`chan_tai_khoan`), do service kiểm tra.
- `thanh_vien_cuoc_tro_chuyen` có khóa chính kép. Index đề xuất: `(tai_khoan_id, ngay_tham_gia DESC)`,
  `tin_nhan(cuoc_tro_chuyen_id, ngay_gui DESC)`, `tin_nhan(cuoc_tro_chuyen_id, thu_tu_thay_doi)` (tải bù), `tin_nhan(nguoi_gui_id, ngay_gui)` (đếm tin đã gửi của một tài khoản để giới hạn tốc độ).
- `thu_tu` là số liên tục theo hội thoại, cấp từ `cuoc_tro_chuyen.thu_tu_cuoi` trong transaction khóa dòng hội thoại;
  `UNIQUE(cuoc_tro_chuyen_id, thu_tu)` và index `(cuoc_tro_chuyen_id, thu_tu_thay_doi)` phục vụ phân trang và tải bù.
