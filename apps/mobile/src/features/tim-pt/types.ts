export type KinhNghiemFilter = 'tat_ca' | 'duoi_1_nam' | '1_3_nam' | 'tren_3_nam';

export type PtTomTat = {
  tai_khoan_id: string;
  ten_hien_thi: string;
  ten_nguoi_dung: string | null;
  anh_dai_dien_tep_tin_id: string | null;
  gioi_thieu: string | null;
  khu_vuc_hoat_dong: string | null;
  chuyen_mon: string[] | null;
  so_nam_kinh_nghiem: number | null;
  hinh_thuc_huan_luyen: 'online' | 'offline' | 'ca_hai' | null;
  trang_thai_xac_minh: string;
  ten_khu_vuc?: string | null;
  so_nguoi_theo_doi?: number;
};

export type TimPtResponse = {
  data: PtTomTat[];
  meta: {
    page: number;
    page_size: number;
    total: number;
    total_pages: number;
  };
};

export type TimPtParams = {
  ma_tinh_thanh?: string;
  ma_phuong_xa?: string;
  kinh_nghiem?: KinhNghiemFilter;
  chuyen_mon?: string;
  page?: number;
  page_size?: number;
};
