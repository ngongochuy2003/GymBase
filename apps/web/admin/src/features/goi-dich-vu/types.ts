import type { NguoiDungNgan } from '@/core/nguoi-dung';

/** `GoiDichVuDto`. Hạn mức `null` là không giới hạn. */
export type GoiDichVu = {
  id: string;
  ma: string;
  ten: string;
  so_lo_trinh_pt_toi_da: number | null;
  so_lo_trinh_tu_tao_toi_da: number | null;
  so_tuan_tu_tao_toi_da: number | null;
  mac_dinh: boolean;
  so_nguoi_dung: number;
  /** Số tài khoản có gói hết hạn trong bảy ngày tới. */
  sap_het_han: number;
};

export type GoiDichVuInput = Pick<
  GoiDichVu,
  'ten' | 'so_lo_trinh_pt_toi_da' | 'so_lo_trinh_tu_tao_toi_da' | 'so_tuan_tu_tao_toi_da'
>;

export type TaiKhoanDungGoi = {
  tai_khoan: NguoiDungNgan | null;
  tai_khoan_id: string;
  ngay_bat_dau: string;
  ngay_ket_thuc: string | null;
};
