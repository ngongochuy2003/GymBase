export type DotThongBao = {
  id: string;
  tieu_de: string;
  noi_dung: string;
  nhom_nhan: string;
  trang_thai: string;
  so_nguoi_nhan: number;
  nguoi_tao_ten: string | null;
  ngay_tao: string;
  ngay_hoan_tat: string | null;
};

export type ThongBaoInput = { tieu_de: string; noi_dung: string; nhom_nhan: string };
