export type TrangThaiHoiThoai = 'dang_cho' | 'da_chap_nhan' | 'tu_choi';

export type LoaiTinNhan = 'van_ban' | 'tep_tin' | 'hon_hop';

export type NhomHoiThoai = 'chinh' | 'cho';

export type CuocTroChuyen = {
  id: string;
  trang_thai_hoi_thoai: TrangThaiHoiThoai;
  la_nguoi_khoi_tao: boolean;
  doi_phuong_id: string;
  doi_phuong_ten: string;
  doi_phuong_username: string | null;
  doi_phuong_vai_tro: 'hoc_vien' | 'pt' | 'ca_hai';
  doi_phuong_anh_id: string | null;
  tin_nhan_cuoi: string | null;
  ngay_cap_nhat: string;
  so_chua_doc: number;
  bi_chan: boolean;
  la_ban_be: boolean;
};

export type TinNhan = {
  id: string;
  cuoc_tro_chuyen_id: string;
  nguoi_gui_id: string;
  loai_tin_nhan: LoaiTinNhan;
  noi_dung: string | null;
  ngay_gui: string;
  la_cua_toi: boolean;
};

export type GuiTinNhanInput = {
  cuoc_tro_chuyen_id?: string;
  nguoi_nhan_id?: string;
  ma_tin_nhan_client: string;
  noi_dung: string;
};
