import type { NguoiDungNgan } from '@/core/nguoi-dung';

export type HoSoPt = {
  tai_khoan_id: string;
  ten_hien_thi: string;
  ten_nguoi_dung: string | null;
  anh_dai_dien_url: string | null;
  khu_vuc: string | null;
  so_nam_kinh_nghiem: number | null;
  so_chung_chi: number;
  trang_thai_xac_minh: string;
  /** Lần cuối PT lưu hồ sơ. */
  ngay_gui: string;
};

export type ChungChi = {
  tep_tin_id: string;
  ten: string;
  don_vi_cap: string | null;
  nam_cap: number | null;
};

export type ChiTietHoSoPt = Omit<HoSoPt, 'so_chung_chi'> & {
  ho_ten: string | null;
  email: string | null;
  dang_hoat_dong: boolean;
  gioi_thieu: string | null;
  chuyen_mon: string[];
  hinh_thuc_huan_luyen: string | null;
  ly_do_tu_choi: string | null;
  nguoi_xac_minh: NguoiDungNgan | null;
  ngay_xac_minh: string | null;
  chung_chi: ChungChi[];
};
