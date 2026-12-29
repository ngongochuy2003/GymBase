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
  ly_do_khoa: string | null;
  ngay_khoa: string | null;
  hai_lop_bat: boolean;
  /** Có giá trị khi tài khoản đã bị xóa: thông tin cá nhân đã gỡ, không thao tác tiếp được. */
  ngay_xoa: string | null;
};

type TaiKhoanInput = {
  ho_ten: string;
  email: string;
  so_dien_thoai: string | null;
  vai_tro: VaiTro;
};

export type TaiKhoanCreateInput = TaiKhoanInput & { mat_khau: string };
export type TaiKhoanUpdateInput = TaiKhoanInput & { dang_hoat_dong: boolean };

export type GoiCuaTaiKhoan = {
  ma: string;
  ten: string;
  ngay_bat_dau: string | null;
  ngay_ket_thuc: string | null;
  dang_dung: boolean;
};

export type ThietBi = {
  id: string;
  nen_tang: string;
  dang_hoat_dong: boolean;
  ngay_hoat_dong_cuoi: string;
};

/** `HoSoQuanTriDto`: phần hồ sơ và hoạt động trên app. Không có dữ liệu sức khỏe. */
export type HoSoTaiKhoan = {
  /** `null` khi người này chưa tạo hồ sơ trên app. */
  ho_so: {
    loai_nguoi_dung: string;
    ten_hien_thi: string;
    ten_nguoi_dung: string | null;
    anh_dai_dien_url: string | null;
    gioi_thieu: string | null;
    khu_vuc: string | null;
    trang_thai_xac_minh: string | null;
    ngay_tao: string;
  } | null;
  goi: GoiCuaTaiKhoan[];
  thiet_bi: ThietBi[];
  so_bai_viet: number;
  so_lo_trinh_quan_ly: number;
  so_lo_trinh_tham_gia: number;
  so_ban_be: number;
  so_lan_bi_bao_cao: number;
};

export type Phien = {
  id: string;
  ten_thiet_bi: string | null;
  ngay_tao: string;
  lan_dung_cuoi: string;
  ngay_het_han: string;
  la_phien_nay: boolean;
};
