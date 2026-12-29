import { taoBoNhan, type BoNhan } from '@/core/nhan';
import {
  LOAI_DANH_MUC,
  MUC_DICH,
  NHOM_NHAN,
  QUYET_DINH,
  TRANG_THAI_BAI_VIET,
  TRANG_THAI_BAO_CAO,
  TRANG_THAI_XAC_MINH,
} from '@/core/nhan-chung';

export const HANH_DONG = taoBoNhan({
  duyet: { label: 'Duyệt PT', badge: 'success' },
  tu_choi: { label: 'Từ chối PT', badge: 'destructive' },
  thu_hoi_xac_minh: { label: 'Thu hồi xác minh PT', badge: 'destructive' },
  khoa: { label: 'Khóa tài khoản', badge: 'destructive' },
  mo_khoa: { label: 'Mở khóa tài khoản', badge: 'success' },
  dat_lai_mat_khau: { label: 'Đặt lại mật khẩu', badge: 'warning' },
  thu_hoi_phien: { label: 'Đăng xuất thiết bị', badge: 'warning' },
  kiem_duyet: { label: 'Kiểm duyệt tệp', badge: 'info' },
  xu_ly_khieu_nai: { label: 'Xử lý khiếu nại', badge: 'info' },
  xem_tep_rieng_tu: { label: 'Xem tệp riêng tư', badge: 'warning' },
  xu_ly_bao_cao: { label: 'Xử lý báo cáo', badge: 'info' },
  an: { label: 'Ẩn', badge: 'destructive' },
  hien: { label: 'Hiện lại', badge: 'success' },
  gan_goi: { label: 'Đổi gói', badge: 'info' },
  gui_thong_bao: { label: 'Gửi thông báo', badge: 'info' },
  tao: { label: 'Tạo', badge: 'neutral' },
  cap_nhat: { label: 'Sửa', badge: 'neutral' },
  bat_hai_lop: { label: 'Bật hai lớp', badge: 'success' },
  tat_hai_lop: { label: 'Tắt hai lớp', badge: 'warning' },
  danh_gia: { label: 'Đánh giá', badge: 'neutral' },
  xac_nhan: { label: 'Xác nhận', badge: 'neutral' },
  huy: { label: 'Hủy', badge: 'neutral' },
  xoa: { label: 'Xóa tài khoản', badge: 'destructive' },
  ket_thuc: { label: 'Kết thúc', badge: 'neutral' },
});

export const LOAI_DOI_TUONG = taoBoNhan({
  tai_khoan: { label: 'Tài khoản', badge: 'neutral' },
  ho_so_pt: { label: 'Hồ sơ PT', badge: 'neutral' },
  tep_tin: { label: 'Ảnh, video', badge: 'neutral' },
  bao_cao_vi_pham: { label: 'Báo cáo', badge: 'neutral' },
  khieu_nai_kiem_duyet: { label: 'Khiếu nại', badge: 'neutral' },
  bai_viet: { label: 'Bài viết', badge: 'neutral' },
  tuong_tac_bai_viet: { label: 'Bình luận', badge: 'neutral' },
  danh_muc: { label: 'Danh mục', badge: 'neutral' },
  goi_dich_vu: { label: 'Gói dịch vụ', badge: 'neutral' },
  tai_khoan_goi: { label: 'Gói của tài khoản', badge: 'neutral' },
  dot_thong_bao: { label: 'Thông báo', badge: 'neutral' },
  lo_trinh: { label: 'Lộ trình', badge: 'neutral' },
  lich_nhiem_vu: { label: 'Lịch tập', badge: 'neutral' },
  nhat_ky_hoat_dong: { label: 'Check-in', badge: 'neutral' },
});

/** Tên tiếng Việt của các trường hay gặp trong dữ liệu trước và sau; trường khác hiện nguyên tên. */
export const TEN_TRUONG: Record<string, string> = {
  ly_do: 'Lý do',
  ghi_chu: 'Ghi chú',
  ghi_chu_xu_ly: 'Ghi chú',
  trang_thai: 'Trạng thái',
  trang_thai_xac_minh: 'Trạng thái xác minh',
  quyet_dinh: 'Quyết định',
  goi: 'Gói',
  ma: 'Mã',
  ten: 'Tên',
  mo_ta: 'Mô tả',
  ma_dinh_danh: 'Loại danh mục',
  dang_dung: 'Đang dùng',
  dang_hoat_dong: 'Đang hoạt động',
  ho_ten: 'Họ tên',
  email: 'Email',
  so_dien_thoai: 'Số điện thoại',
  vai_tro: 'Vai trò',
  phien_id: 'Mã phiên',
  tat_ca: 'Mọi thiết bị',
  muc_dich: 'Nơi dùng',
  an_noi_dung: 'Ẩn nội dung',
  o_da_doi: 'Thông tin đã đổi',
  den_ngay: 'Đến ngày',
  tieu_de: 'Tiêu đề',
  noi_dung: 'Nội dung',
  nhom_nhan: 'Người nhận',
  so_lo_trinh_pt_toi_da: 'Lộ trình PT tối đa',
  so_lo_trinh_tu_tao_toi_da: 'Lộ trình tự tạo tối đa',
  so_tuan_tu_tao_toi_da: 'Số tuần tự tạo tối đa',
};

const VAI_TRO = taoBoNhan({
  Admin: { label: 'Quản trị', badge: 'primary' },
  User: { label: 'Người dùng', badge: 'neutral' },
});

const LY_DO = taoBoNhan({
  policy_violation: { label: 'Vi phạm quy định', badge: 'neutral' },
});

/** `trang_thai` nghĩa khác nhau tùy đối tượng nên chọn bộ nhãn theo loại đối tượng của dòng nhật ký. */
const TRANG_THAI: Record<string, BoNhan> = {
  ho_so_pt: TRANG_THAI_XAC_MINH,
  bai_viet: TRANG_THAI_BAI_VIET,
  bao_cao_vi_pham: TRANG_THAI_BAO_CAO,
};

const GIA_TRI: Record<string, BoNhan> = {
  ly_do: LY_DO,
  quyet_dinh: QUYET_DINH,
  nhom_nhan: NHOM_NHAN,
  ma_dinh_danh: LOAI_DANH_MUC,
  muc_dich: MUC_DICH,
  vai_tro: VAI_TRO,
};

/** Chữ tiếng Việt của một giá trị enum; giá trị là chữ người nhập thì giữ nguyên. */
export function hienGiaTriEnum(loaiDoiTuong: string, truong: string, giaTri: string) {
  if (truong === 'o_da_doi') return TEN_TRUONG[giaTri] ?? giaTri;
  const bo = truong === 'trang_thai' ? TRANG_THAI[loaiDoiTuong] : GIA_TRI[truong];
  return bo?.get(giaTri).label ?? giaTri;
}
