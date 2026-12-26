import { taoBoNhan } from './nhan';

/** Nhãn của các enum xuất hiện ở nhiều feature. Enum chỉ một feature dùng thì khai báo trong feature đó. */

export const LOAI_NGUOI_DUNG = taoBoNhan({
  hoc_vien: { label: 'Học viên', badge: 'info' },
  pt: { label: 'PT', badge: 'primary' },
  ca_hai: { label: 'PT và học viên', badge: 'primary' },
});

export const TRANG_THAI_XAC_MINH = taoBoNhan({
  chua_xac_minh: { label: 'Chờ duyệt', badge: 'warning' },
  dang_xem_xet: { label: 'Chờ duyệt', badge: 'warning' },
  da_xac_minh: { label: 'Đã xác minh', badge: 'success' },
  tu_choi: { label: 'Bị từ chối', badge: 'destructive' },
});

export const TRANG_THAI_KIEM_DUYET = taoBoNhan({
  can_xem_xet: { label: 'Cần xem', badge: 'warning' },
  cho_kiem_duyet: { label: 'Đang chờ quét', badge: 'neutral' },
  dang_kiem_duyet: { label: 'Đang quét', badge: 'neutral' },
  da_duyet: { label: 'Đã duyệt', badge: 'success' },
  khong_can: { label: 'Không cần duyệt', badge: 'neutral' },
  tu_choi: { label: 'Bị từ chối', badge: 'destructive' },
  bi_go: { label: 'Đã gỡ', badge: 'destructive' },
});

export const TRANG_THAI_BAI_VIET = taoBoNhan({
  da_dang: { label: 'Đang hiện', badge: 'success' },
  an: { label: 'Đang ẩn', badge: 'warning' },
  nhap: { label: 'Bản nháp', badge: 'neutral' },
  go_bo: { label: 'Đã gỡ', badge: 'destructive' },
});

export const TRANG_THAI_BAO_CAO = taoBoNhan({
  moi: { label: 'Mới', badge: 'warning' },
  dang_xu_ly: { label: 'Đang xử lý', badge: 'info' },
  da_giai_quyet: { label: 'Đã giải quyết', badge: 'success' },
  bo_qua: { label: 'Bỏ qua', badge: 'neutral' },
});

/** Tên hiển thị của `ma_dinh_danh`; loại chưa khai báo ở đây vẫn hiện bằng mã. */
export const LOAI_DANH_MUC = taoBoNhan({
  muc_tieu_tap_luyen: { label: 'Mục tiêu tập luyện', badge: 'neutral' },
  chuyen_mon_pt: { label: 'Chuyên môn PT', badge: 'neutral' },
  trinh_do_tap: { label: 'Trình độ tập', badge: 'neutral' },
  khu_vuc: { label: 'Khu vực', badge: 'neutral' },
});

/** Khớp `muc_dich` trong `FilePolicy` của backend. */
export const MUC_DICH = taoBoNhan({
  avatar: { label: 'Ảnh đại diện', badge: 'neutral' },
  post: { label: 'Bài viết', badge: 'neutral' },
  gym_photo: { label: 'Ảnh phòng tập', badge: 'neutral' },
  progress: { label: 'Ảnh tiến độ', badge: 'neutral' },
  check_in: { label: 'Check-in', badge: 'neutral' },
  lo_trinh: { label: 'Ảnh lộ trình', badge: 'neutral' },
  tin_nhan_anh: { label: 'Ảnh tin nhắn', badge: 'neutral' },
  tin_nhan_video: { label: 'Video tin nhắn', badge: 'neutral' },
  tin_nhan_ghi_am: { label: 'Ghi âm tin nhắn', badge: 'neutral' },
  chung_chi_pt: { label: 'Chứng chỉ PT', badge: 'neutral' },
});

export const QUYET_DINH = taoBoNhan({
  da_duyet: { label: 'Duyệt', badge: 'success' },
  tu_choi: { label: 'Từ chối', badge: 'destructive' },
  bi_go: { label: 'Gỡ', badge: 'destructive' },
  khoi_phuc: { label: 'Đưa lại hàng chờ', badge: 'info' },
  can_xem_xet: { label: 'Chuyển người xem', badge: 'warning' },
});

export const NHOM_NHAN = taoBoNhan({
  tat_ca: { label: 'Tất cả người dùng', badge: 'neutral' },
  pt: { label: 'Chỉ PT', badge: 'neutral' },
  hoc_vien: { label: 'Chỉ học viên', badge: 'neutral' },
});
