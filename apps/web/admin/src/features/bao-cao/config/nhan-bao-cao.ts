import type { FilterTab } from '@gymbase/web-shared/components';
import { taoBoNhan } from '@/core/nhan';
import { TRANG_THAI_BAO_CAO } from '@/core/nhan-chung';

export const TRANG_THAI_TABS: readonly FilterTab[] = TRANG_THAI_BAO_CAO.options;
export const TRANG_THAI_MAC_DINH = 'moi';

export const LOAI_DOI_TUONG = taoBoNhan({
  bai_viet: { label: 'Bài viết', badge: 'neutral' },
  tuong_tac_bai_viet: { label: 'Bình luận', badge: 'neutral' },
  tai_khoan: { label: 'Tài khoản', badge: 'neutral' },
  tin_nhan: { label: 'Tin nhắn', badge: 'neutral' },
  tep_tin: { label: 'Ảnh, video', badge: 'neutral' },
});

export const LY_DO_BAO_CAO = taoBoNhan({
  spam: { label: 'Spam', badge: 'neutral' },
  gia_mao: { label: 'Giả mạo', badge: 'neutral' },
  quay_roi: { label: 'Quấy rối', badge: 'neutral' },
  noi_dung_xau: { label: 'Nội dung xấu', badge: 'neutral' },
  khac: { label: 'Khác', badge: 'neutral' },
});

const LOAI_AN_DUOC = ['bai_viet', 'tuong_tac_bai_viet'];
export const anDuoc = (loaiDoiTuong: string) => LOAI_AN_DUOC.includes(loaiDoiTuong);

const TRANG_THAI_CON_MO = ['moi', 'dang_xu_ly'];
export const conMo = (trangThai: string) => TRANG_THAI_CON_MO.includes(trangThai);
