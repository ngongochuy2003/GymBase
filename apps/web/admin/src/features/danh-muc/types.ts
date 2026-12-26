export type DanhMuc = {
  id: string;
  ma_dinh_danh: string;
  ma: string;
  ten: string;
  mo_ta: string | null;
  cap: number | null;
  danh_muc_cap_tren_id: string | null;
  dang_dung: boolean;
  ngay_tao: string;
};

export type LoaiDanhMuc = { ma_dinh_danh: string; dang_dung: number; tong: number };

export type DanhMucCreateInput = {
  ma_dinh_danh: string;
  ma: string;
  ten: string;
  mo_ta: string | null;
  danh_muc_cap_tren_id: string | null;
};
export type DanhMucUpdateInput = Pick<DanhMuc, 'ten' | 'mo_ta' | 'dang_dung'>;
