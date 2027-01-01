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
  an_toan_tre_em: { label: 'An toàn trẻ em', badge: 'neutral' },
  tinh_duc: { label: 'Tình dục, khỏa thân', badge: 'neutral' },
  nguy_hiem: { label: 'Bạo lực, nguy hiểm', badge: 'neutral' },
  suc_khoe_sai_lech: { label: 'Sức khỏe sai lệch, chất cấm', badge: 'neutral' },
  lua_dao: { label: 'Lừa đảo, giả mạo, spam', badge: 'neutral' },
  rieng_tu: { label: 'Quyền riêng tư', badge: 'neutral' },
  ban_quyen: { label: 'Bản quyền, thương hiệu', badge: 'neutral' },
  quan_he_pt: { label: 'Quan hệ PT – học viên', badge: 'neutral' },
});

const LOAI_AN_DUOC = ['bai_viet', 'tuong_tac_bai_viet'];
export const anDuoc = (loaiDoiTuong: string) => LOAI_AN_DUOC.includes(loaiDoiTuong);

const TRANG_THAI_CON_MO = ['moi', 'dang_xu_ly'];
export const conMo = (trangThai: string) => TRANG_THAI_CON_MO.includes(trangThai);

export const BIEN_PHAP = taoBoNhan({
  an_noi_dung: { label: 'Ẩn nội dung', badge: 'neutral' },
  khoa_tai_khoan: { label: 'Khóa tài khoản', badge: 'neutral' },
  an_va_khoa: { label: 'Ẩn nội dung và khóa tài khoản', badge: 'neutral' },
  khac: { label: 'Không ẩn, không khóa', badge: 'neutral' },
});
