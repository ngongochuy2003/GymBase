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
  /** Số thứ tự của tin cuối: so với số đang có để biết hội thoại nào cần tải bù. */
  thu_tu_cuoi: number;
  /** Mốc đối phương đã xem đến (ISO); tin của tôi gửi trước mốc này là "đã xem". */
  doi_phuong_doc_den: string | null;
  tat_thong_bao: boolean;
};

export type TinNhan = {
  id: string;
  cuoc_tro_chuyen_id: string;
  nguoi_gui_id: string;
  loai_tin_nhan: LoaiTinNhan;
  noi_dung: string | null;
  ngay_gui: string;
  la_cua_toi: boolean;
  /** Vị trí trong hội thoại, không đổi. */
  thu_tu: number;
  /** Số của lần đổi cuối (gửi, thu hồi): dùng để khử trùng sự kiện và tải bù. */
  thu_tu_thay_doi: number;
  /** Đã thu hồi: `noi_dung` rỗng. */
  da_xoa: boolean;
};

export type KetQuaTaiBu = { tin_nhan: TinNhan[]; con_nua: boolean };

/** Dữ liệu sự kiện `TinNhanThayDoi`: chỉ báo tin nào đổi, nội dung lấy từ trạng thái "đã thu hồi". */
export type SuKienTinNhanThayDoi = {
  id: string;
  cuoc_tro_chuyen_id: string;
  thu_tu_thay_doi: number;
};

/** Dữ liệu sự kiện `DaDoc`: `tai_khoan_id` đã xem đến `ngay_doc_den`. */
export type SuKienDaDoc = {
  cuoc_tro_chuyen_id: string;
  tai_khoan_id: string;
  ngay_doc_den: string;
};

/** Tin của tôi chưa được server xác nhận (đang gửi hoặc gửi lỗi, bấm để gửi lại). */
export type TinDangGui = {
  ma_tin_nhan_client: string;
  noi_dung: string;
  ngay_gui: string;
  trang_thai: 'dang_gui' | 'loi';
  cuoc_tro_chuyen_id?: string;
  nguoi_nhan_id?: string;
};

export type GuiTinNhanInput = {
  cuoc_tro_chuyen_id?: string;
  nguoi_nhan_id?: string;
  ma_tin_nhan_client: string;
  noi_dung: string;
};
