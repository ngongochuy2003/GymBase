export type TrangThaiKiemDuyet =
  | 'khong_can'
  | 'cho_kiem_duyet'
  | 'dang_kiem_duyet'
  | 'da_duyet'
  | 'can_xem_xet'
  | 'tu_choi'
  | 'bi_go';

export interface TrangThaiKiemDuyetDto {
  file_id: string;
  trang_thai_kiem_duyet: TrangThaiKiemDuyet;
  ma_ly_do: string | null;
  thong_diep: string;
  co_the_khieu_nai: boolean;
  da_khieu_nai: boolean;
  ngay_duyet: string | null;
}

export interface KhieuNaiKetQuaDto {
  khieu_nai_id: string;
  file_id: string;
  trang_thai: string;
  ngay_tao: string;
}

export type LoaiDoiTuongBaoCao =
  'bai_viet' | 'tuong_tac_bai_viet' | 'tai_khoan' | 'tin_nhan' | 'tep_tin';

export type LyDoBaoCao =
  | 'an_toan_tre_em'
  | 'tinh_duc'
  | 'quay_roi'
  | 'nguy_hiem'
  | 'suc_khoe_sai_lech'
  | 'lua_dao'
  | 'rieng_tu'
  | 'ban_quyen'
  | 'quan_he_pt'
  | 'khac';

export interface TaoBaoCaoRequest {
  loai_doi_tuong: LoaiDoiTuongBaoCao;
  doi_tuong_id: string;
  ly_do: LyDoBaoCao;
  mo_ta?: string;
  muc_do_nghiem_trong?: boolean;
}

export interface BaoCaoDto {
  id: string;
  loai_doi_tuong: LoaiDoiTuongBaoCao;
  doi_tuong_id: string;
  ly_do: LyDoBaoCao;
  trang_thai: string;
  ngay_tao: string;
}
