import type { NguoiDungNgan } from '@/core/nguoi-dung';

export type NhatKy = {
  id: string;
  loai_doi_tuong: string;
  doi_tuong_id: string;
  ten_doi_tuong: string | null;
  hanh_dong: string;
  nguoi_thuc_hien: NguoiDungNgan | null;
  du_lieu_truoc: unknown;
  du_lieu_sau: unknown;
  ngay_thuc_hien: string;
};
