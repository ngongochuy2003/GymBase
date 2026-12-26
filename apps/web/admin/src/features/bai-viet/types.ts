import type { NguoiDungNgan } from '@/core/nguoi-dung';

export type TepBaiViet = {
  tep_tin_id: string;
  loai_mime: string;
  url: string | null;
  trang_thai_kiem_duyet: string;
};

export type BaiViet = {
  id: string;
  tac_gia: NguoiDungNgan | null;
  noi_dung: string | null;
  loai_bai_viet: string;
  che_do_hien_thi: string;
  trang_thai: string;
  so_luot_thich: number;
  so_binh_luan: number;
  so_bao_cao_mo: number;
  ngay_tao: string;
  tep: TepBaiViet[];
};

export type BinhLuan = {
  id: string;
  bai_viet_id: string;
  nguoi_viet: NguoiDungNgan | null;
  noi_dung: string | null;
  dang_hien: boolean;
  ngay_tao: string;
};

export type AnInput = { id: string; lyDo: string };
