export type TrangThaiHoiThoai = 'dang_cho' | 'da_chap_nhan' | 'tu_choi';

export type LoaiTinNhan = 'van_ban' | 'tep_tin' | 'hon_hop' | 'cuoc_goi';

export type LoaiTep = 'anh' | 'video' | 'ghi_am';

/** Tệp trên máy chờ tải lên để đính kèm vào tin. */
export type TepGui = {
  uri: string;
  loai: LoaiTep;
  mime?: string;
  sizeBytes?: number;
  /** Kích thước ảnh, video (px), để khung hiện đúng tỉ lệ. */
  rong?: number;
  cao?: number;
};

export type NhomHoiThoai = 'chinh' | 'cho';

export type LoaiCuocTroChuyen = 'truc_tiep' | 'nhom';

export type CuocTroChuyen = {
  id: string;
  /** Mặc định `truc_tiep` khi server cũ chưa trả trường này. */
  loai_cuoc_tro_chuyen?: LoaiCuocTroChuyen;
  trang_thai_hoi_thoai: TrangThaiHoiThoai;
  la_nguoi_khoi_tao: boolean;
  /** Các trường `doi_phuong_*` là null với Nhóm chat. */
  doi_phuong_id: string | null;
  doi_phuong_ten: string | null;
  doi_phuong_username: string | null;
  doi_phuong_vai_tro: 'hoc_vien' | 'pt' | 'ca_hai' | null;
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
  /** Chỉ có với Nhóm chat: tên nhóm, lộ trình gắn với nhóm, số người, và nhóm chỉ đọc (lộ trình đã đóng). */
  ten_nhom?: string | null;
  lo_trinh_id?: string | null;
  so_thanh_vien?: number;
  chi_doc?: boolean;
};

/** Một thành viên Nhóm chat và mốc người đó đã xem đến (null: chưa xem gì). */
export type ThanhVienNhom = {
  tai_khoan_id: string;
  ten_hien_thi: string;
  anh_dai_dien_tep_tin_id: string | null;
  la_toi: boolean;
  la_pt: boolean;
  ngay_doc_den: string | null;
};

/** Dữ liệu sự kiện `HoiThoaiThayDoi`: hiện chỉ có `thanh_vien` (nhóm có người vào hoặc rời). */
export type SuKienHoiThoaiThayDoi = {
  cuoc_tro_chuyen_id: string;
  loai_thay_doi: string;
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
  /** Chỉ có ở dòng `cuoc_goi`: cuộc gọi tạo ra dòng này. */
  cuoc_goi_id?: string | null;
  /** Tệp đính kèm; null khi tin chỉ có chữ hoặc đã thu hồi. */
  tep_tin_id?: string | null;
  loai_tep?: LoaiTep | null;
  cam_xuc?: CamXuc[];
  /** Mã app đặt lúc gửi; server chỉ trả cho người gửi. */
  ma_tin_nhan_client?: string | null;
};

/** Một loại cảm xúc trên một tin: số người thả, và mình có thả loại này không. */
export type CamXuc = { cam_xuc: string; so_luong: number; cua_toi: boolean };

/** Dữ liệu sự kiện `CamXucThayDoi`. */
export type SuKienCamXucThayDoi = {
  id: string;
  cuoc_tro_chuyen_id: string;
  thu_tu_thay_doi: number;
  cam_xuc: CamXuc[];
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
  tep?: TepGui;
  /** Có sau khi tải xong, để gửi lại không tải lên lần nữa. */
  tep_tin_id?: string;
  /** Lý do gửi thất bại đọc được, để hiện cho người gửi. */
  ly_do?: string;
  /** Server từ chối hẳn tin này (quá dài, tệp không hợp lệ...): không chặn các tin sau. */
  bi_tu_choi?: boolean;
  /** Phần trăm đã tải lên của tệp. */
  phan_tram?: number;
};

export type GuiTinNhanInput = {
  cuoc_tro_chuyen_id?: string;
  nguoi_nhan_id?: string;
  ma_tin_nhan_client: string;
  noi_dung: string;
  tep_tin_id?: string;
};
