# 10. Liên kết đa hình

Bốn bảng trỏ tới bảng khác bằng cặp `(loai_doi_tuong, doi_tuong_id)`. Cặp này **không có khóa ngoại** trong database,
nên service phải kiểm tra loại đích hợp lệ, chủ sở hữu và quyền. Cần job nền kiểm tra dữ liệu mồ côi.

```mermaid
flowchart LR
    subgraph Nguon["Bảng dùng liên kết đa hình"]
        tep_tin
        lich_su_chinh_sua
        thong_bao
        bao_cao_vi_pham
    end

    tep_tin -.-> bai_viet
    tep_tin -.-> tin_nhan
    tep_tin -.-> nhat_ky_hoat_dong
    tep_tin -.-> ho_so_nguoi_dung

    lich_su_chinh_sua -.-> nhat_ky_hoat_dong
    lich_su_chinh_sua -.-> lo_trinh
    lich_su_chinh_sua -.-> lich_nhiem_vu
    lich_su_chinh_sua -.-> bao_cao_vi_pham

    thong_bao -.-> lich_nhiem_vu
    thong_bao -.-> tin_nhan

    bao_cao_vi_pham -.-> bai_viet
    bao_cao_vi_pham -.-> tuong_tac_bai_viet
    bao_cao_vi_pham -.-> tai_khoan
    bao_cao_vi_pham -.-> tin_nhan
```

| Bảng nguồn | Các giá trị `loai_doi_tuong` theo tài liệu |
| --- | --- |
| `tep_tin` | `bai_viet`, `tin_nhan`, `nhat_ky_hoat_dong`, `ho_so_nguoi_dung`, `lo_trinh`, `lich_nhiem_vu`, `chi_so_co_the`, `lo_trinh_nhap` (kèm cột `muc_dich` đề xuất để phân biệt loại file) |
| `lich_su_chinh_sua` | `nhat_ky_hoat_dong`, `lo_trinh`, `lich_nhiem_vu`, `bao_cao_vi_pham` (danh sách còn mở) |
| `thong_bao` | `lich_nhiem_vu`, `tin_nhan` (còn mở) |
| `bao_cao_vi_pham` | `bai_viet`, `tuong_tac_bai_viet`, `tai_khoan`, `tin_nhan` |

## Quy ước đề xuất

- Mỗi bảng có một danh sách `loai_doi_tuong` hợp lệ khai báo ở một chỗ (enum kèm `CHECK`), không để chuỗi tự do.
- Mỗi loại có một hàm kiểm tra: đối tượng còn tồn tại, người thao tác có quyền trên đối tượng đó.
- Job dọn dữ liệu mồ côi chạy định kỳ cho cả bốn bảng.
- Nếu sau này có yêu cầu truy vết nghiêm ngặt hơn, có thể thêm bảng liên kết riêng cho từng module mà không đổi cấu trúc khóa S3.
