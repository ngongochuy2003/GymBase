export type LoaiCuocGoi = 'thoai' | 'video';

export type TrangThaiCuocGoi = 'do_chuong' | 'dang_goi' | 'ket_thuc';

export type KetQuaCuocGoi = 'hoan_thanh' | 'nho' | 'tu_choi' | 'huy' | 'ban' | 'loi';

/** Thông tin vào phòng LiveKit: `url` signaling và `token` chỉ vào được đúng phòng của cuộc gọi. */
export type PhongCuocGoi = { url: string; token: string; het_han_token: string };

/** `CuocGoiDto` của API `cuoc-goi`. `phong` chỉ có khi người gọi vừa bắt đầu hoặc người nhận vừa nghe. */
export type CuocGoi = {
  id: string;
  cuoc_tro_chuyen_id: string;
  nguoi_goi_id: string;
  loai: LoaiCuocGoi;
  trang_thai: TrangThaiCuocGoi;
  ket_qua: KetQuaCuocGoi | null;
  ngay_tao: string;
  ngay_het_han: string;
  ngay_bat_dau: string | null;
  ngay_ket_thuc: string | null;
  la_nguoi_goi: boolean;
  phong: PhongCuocGoi | null;
};

/** Sự kiện `CuocGoiDen` (chỉ gửi người nhận). */
export type SuKienCuocGoiDen = {
  cuoc_goi_id: string;
  cuoc_tro_chuyen_id: string;
  nguoi_goi_id: string;
  ten_nguoi_goi: string;
  loai: LoaiCuocGoi;
  ngay_het_han: string;
};

/** Sự kiện `CuocGoiThayDoi` (gửi cả hai bên). */
export type SuKienCuocGoiThayDoi = {
  cuoc_goi_id: string;
  trang_thai: TrangThaiCuocGoi;
  ket_qua: KetQuaCuocGoi | null;
};

export type BatDauCuocGoiInput = {
  cuoc_tro_chuyen_id: string;
  ma_client: string;
  loai: LoaiCuocGoi;
};
