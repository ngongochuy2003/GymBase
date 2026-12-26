import type { NguoiDungNgan } from '@/core/nguoi-dung';
import type { ViecCho } from '@/features/viec-cho';

export type DiemTheoNgay = {
  /** `YYYY-MM-DD`, ngày theo giờ Việt Nam. */
  ngay: string;
  tai_khoan_moi: number;
  bai_viet_moi: number;
  check_in: number;
};

export type NhanSoLuong = { ma: string; ten: string; so_luong: number };

export type GoiDangDung = {
  id: string;
  ma: string;
  ten: string;
  mac_dinh: boolean;
  so_nguoi_dung: number;
  sap_het_han: number;
};

export type ViecUuTien = {
  loai: 'pt' | 'bao_cao' | 'khieu_nai';
  /** Tài khoản PT, báo cáo hoặc tệp bị khiếu nại, tùy `loai`. */
  id: string;
  nguoi: NguoiDungNgan | null;
  chi_tiet: string | null;
  nghiem_trong: boolean;
  tu_luc: string;
};

/** `TongQuanDto` của `GET /tong-quan`. Các số "mới" tính trong `so_ngay` ngày gần nhất. */
export type TongQuan = {
  so_ngay: number;
  nguoi_dung: {
    tong: number;
    hoc_vien: number;
    pt: number;
    ca_hai: number;
    chua_co_ho_so: number;
    quan_tri: number;
    bi_khoa: number;
    dung_gan_day: number;
    moi: number;
    moi_ky_truoc: number;
  };
  pt: { tong: number; da_xac_minh: number; cho_duyet: number; tu_choi: number };
  goi_dich_vu: GoiDangDung[];
  lo_trinh: {
    dang_hoat_dong: number;
    tam_dung: number;
    hoan_thanh: number;
    that_bai: number;
    moi: number;
    hoc_vien_dang_tap: number;
  };
  noi_dung: {
    tong_bai_viet: number;
    bai_viet_dang_an: number;
    bai_viet_moi: number;
    binh_luan_moi: number;
    luot_thich_moi: number;
    tin_nhan_moi: number;
    cuoc_goi_moi: number;
    ket_ban_moi: number;
  };
  viec_cho: ViecCho;
  viec_uu_tien: ViecUuTien[];
  theo_ngay: DiemTheoNgay[];
  muc_tieu: NhanSoLuong[];
  thiet_bi: NhanSoLuong[];
};
