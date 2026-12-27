/** Người mình đã chặn (`GET /ket-noi/chan`). */
export type NguoiDaChan = {
  tai_khoan_id: string;
  ten_hien_thi: string;
  anh_dai_dien_tep_tin_id: string | null;
};

export type TrangThaiKetBan =
  | 'chua_ket_ban'
  | 'da_gui_loi_moi'
  | 'nhan_loi_moi'
  | 'ban_be';

export type VaiTroKetNoiFilter = 'tat_ca' | 'pt' | 'hoc_vien';

export type TabKetNoi = 'ban-be' | 'dang-theo-doi' | 'nguoi-theo-doi';

export type TrangThaiKetNoi = {
  tai_khoan_id: string;
  trang_thai_ket_ban: TrangThaiKetBan;
  loi_moi_id: string | null;
  dang_theo_doi: boolean;
  duoc_theo_doi: boolean;
  da_chan: boolean;
  bi_chan: boolean;
};

export type LoaiNguoiDungKetNoi = 'hoc_vien' | 'pt' | 'ca_hai' | 0 | 1 | 2;

/**
 * Chuẩn hóa nhận diện PT (`pt` hoặc `ca_hai`).
 * Hỗ trợ cả số enum cũ (1 = pt, 2 = ca_hai) phòng trường hợp API chưa serialize sang chuỗi.
 */
export function laVaiTroPt(loai: LoaiNguoiDungKetNoi | string | number | null | undefined): boolean {
  return loai === 'pt' || loai === 'ca_hai' || loai === 1 || loai === 2;
}

export type NguoiKetNoi = {
  tai_khoan_id: string;
  ten_hien_thi: string;
  ten_nguoi_dung: string | null;
  loai_nguoi_dung: LoaiNguoiDungKetNoi;
  anh_dai_dien_tep_tin_id: string | null;
  trang_thai_ket_ban: TrangThaiKetBan;
  loi_moi_id: string | null;
  dang_theo_doi: boolean;
  duoc_theo_doi: boolean;
};

export type TongQuanKetNoi = {
  so_ban_be: number;
  so_dang_theo_doi: number;
  so_nguoi_theo_doi: number;
};
