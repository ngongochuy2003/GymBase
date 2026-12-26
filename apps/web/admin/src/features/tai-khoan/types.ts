import type { VaiTro } from './config/vai-tro';

/** `TaiKhoanDto` của `/api/v1/web/users`; không bao giờ chứa mật khẩu. */
export type TaiKhoan = {
  id: string;
  ten_dang_nhap: string | null;
  ho_ten: string;
  email: string | null;
  so_dien_thoai: string | null;
  vai_tro: string;
  dang_hoat_dong: boolean;
  ngay_tao: string;
  ngay_chinh_sua: string | null;
};

type TaiKhoanInput = {
  ho_ten: string;
  email: string;
  so_dien_thoai: string | null;
  vai_tro: VaiTro;
};

export type TaiKhoanCreateInput = TaiKhoanInput & { mat_khau: string };
export type TaiKhoanUpdateInput = TaiKhoanInput & { dang_hoat_dong: boolean };
