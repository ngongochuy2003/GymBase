export type TrangThaiKhangCao = 'cho_duyet' | 'chap_nhan' | 'tu_choi';

export type KhangCao = {
  id: string;
  tai_khoan_id: string;
  ho_ten: string;
  email: string | null;
  ly_do_khoa: string | null;
  noi_dung: string;
  trang_thai: TrangThaiKhangCao;
  phan_hoi: string | null;
  ngay_tao: string;
  ngay_xu_ly: string | null;
};
