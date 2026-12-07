import { getMobClient } from '@/core/api/mobile-client';

export type HocVienDuDieuKienApi = {
  tai_khoan_id: string;
  ten_hien_thi: string;
  ten_nguoi_dung: string | null;
  loai_nguoi_dung: 'hoc_vien' | 'pt' | 'ca_hai';
  anh_dai_dien_tep_tin_id: string | null;
};

export type ThanhVienLoTrinhApi = {
  id: string;
  hoc_vien_id: string;
  ten_hien_thi: string;
  ten_nguoi_dung: string | null;
  anh_dai_dien_tep_tin_id: string | null;
  trang_thai:
    | 'cho_chap_nhan'
    | 'tham_gia'
    | 'tu_choi'
    | 'da_huy'
    | 'da_ket_thuc'
    | 'cham_dut';
  pham_vi_chia_se: string[];
  ngay_moi: string;
  ngay_phan_hoi: string | null;
  ngay_bat_dau: string | null;
  ngay_ket_thuc: string | null;
};

export type LoTrinhApi = {
  id: string;
  pt_id: string | null;
  pt_ten: string | null;
  nguoi_tao_id: string;
  loai_lo_trinh: 'don' | 'nhom';
  ten_lo_trinh: string;
  mo_ta: string | null;
  ngay_bat_dau: string;
  ngay_ket_thuc: string | null;
  trang_thai: 'dang_hoat_dong' | 'tam_dung' | 'hoan_thanh' | 'that_bai';
  ly_do_dong: string | null;
  thanh_vien: ThanhVienLoTrinhApi[];
};

export type LoiMoiLoTrinhApi = {
  thanh_vien_id: string;
  lo_trinh_id: string;
  ten_lo_trinh: string;
  loai_lo_trinh: 'don' | 'nhom';
  mo_ta: string | null;
  ngay_bat_dau: string;
  ngay_ket_thuc: string | null;
  pt_id: string;
  pt_ten: string;
  loi_nhan: string | null;
  pham_vi_chia_se: string[];
  trang_thai: string;
  ngay_moi: string;
};

export type TaoLoTrinhInput = {
  ten_lo_trinh: string;
  loai_lo_trinh: 'don' | 'nhom';
  mo_ta?: string;
  ngay_bat_dau: string;
  ngay_ket_thuc?: string;
  hoc_vien_ids?: string[];
  pham_vi_chia_se?: string[];
  loi_nhan?: string;
};

export type MoiHocVienInput = {
  hoc_vien_id: string;
  pham_vi_chia_se?: string[];
  loi_nhan?: string;
};

export const loTrinhApi = {
  async layBanBeDuDieuKien(): Promise<HocVienDuDieuKienApi[]> {
    const { data } = await getMobClient().get<HocVienDuDieuKienApi[]>(
      '/lo-trinh/ban-be-du-dieu-kien',
    );
    return data;
  },

  async layLoTrinhQuanLy(): Promise<LoTrinhApi[]> {
    const { data } = await getMobClient().get<LoTrinhApi[]>('/lo-trinh/quan-ly');
    return data;
  },

  async layLoTrinhCuaToi(): Promise<LoTrinhApi[]> {
    const { data } = await getMobClient().get<LoTrinhApi[]>('/lo-trinh/cua-toi');
    return data;
  },

  async layLoiMoi(): Promise<LoiMoiLoTrinhApi[]> {
    const { data } = await getMobClient().get<LoiMoiLoTrinhApi[]>('/lo-trinh/loi-moi');
    return data;
  },

  async tao(input: TaoLoTrinhInput): Promise<LoTrinhApi> {
    const { data } = await getMobClient().post<LoTrinhApi>('/lo-trinh', input);
    return data;
  },

  async moiHocVien(loTrinhId: string, input: MoiHocVienInput): Promise<ThanhVienLoTrinhApi> {
    const { data } = await getMobClient().post<ThanhVienLoTrinhApi>(
      `/lo-trinh/${loTrinhId}/moi`,
      input,
    );
    return data;
  },

  async chapNhanLoiMoi(
    thanhVienId: string,
    phamViChiaSe?: string[],
  ): Promise<ThanhVienLoTrinhApi> {
    const { data } = await getMobClient().post<ThanhVienLoTrinhApi>(
      `/lo-trinh/loi-moi/${thanhVienId}/chap-nhan`,
      { pham_vi_chia_se: phamViChiaSe },
    );
    return data;
  },

  async tuChoiLoiMoi(thanhVienId: string, lyDo?: string): Promise<ThanhVienLoTrinhApi> {
    const { data } = await getMobClient().post<ThanhVienLoTrinhApi>(
      `/lo-trinh/loi-moi/${thanhVienId}/tu-choi`,
      { ly_do: lyDo },
    );
    return data;
  },

  async roiLoTrinh(loTrinhId: string, lyDo?: string): Promise<ThanhVienLoTrinhApi> {
    const { data } = await getMobClient().post<ThanhVienLoTrinhApi>(
      `/lo-trinh/${loTrinhId}/roi`,
      { ly_do: lyDo },
    );
    return data;
  },
};
