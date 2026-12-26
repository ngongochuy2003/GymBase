import type { NguoiDungNgan } from '@/core/nguoi-dung';

/** `LoTrinhQuanTriDto`: chỉ để theo dõi, không kèm dữ liệu sức khỏe của học viên. */
export type LoTrinh = {
  id: string;
  ten_lo_trinh: string;
  loai_lo_trinh: string;
  trang_thai: string;
  pt: NguoiDungNgan | null;
  nguoi_tao: NguoiDungNgan | null;
  so_tham_gia: number;
  so_cho_chap_nhan: number;
  ngay_bat_dau: string;
  ngay_ket_thuc: string | null;
  ngay_tao: string;
};
