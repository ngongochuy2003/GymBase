/** Các loại thông báo, trùng tên `LoaiThongBao` của backend; id kênh Android suy ra từ đây (`idKenhAndroid`). */
export const LOAI_THONG_BAO = [
  'nhac_an',
  'nhac_tap',
  'tin_nhan',
  'danh_gia',
  'loi_moi_lo_trinh',
  'check_in',
  'nhac_can_nang',
  'nhac_anh_co_the',
  'cap_nhat_lo_trinh',
  'xac_minh_pt',
  'he_thong',
  'loi_moi_ket_ban',
  'chap_nhan_ket_ban',
] as const;
export type LoaiThongBao = (typeof LOAI_THONG_BAO)[number];

/** Một dòng hộp thư (`GET /thong-bao`). `loai_thong_bao` là chuỗi: server có thể thêm loại mới trước khi app cập nhật. */
export interface ThongBaoDto {
  id: string;
  loai_thong_bao: string;
  tieu_de: string;
  noi_dung: string | null;
  loai_doi_tuong: string | null;
  doi_tuong_id: string | null;
  /** ISO 8601 (UTC): lúc thông báo tới hạn. */
  thoi_diem: string;
  da_doc: boolean;
}

export interface HopThuDto {
  data: ThongBaoDto[];
  con_nua: boolean;
}
