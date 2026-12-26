export type MucHangCho = {
  file_id: string;
  nguoi_tai_len_id: string;
  nguoi_tai_len_ten: string | null;
  muc_dich: string | null;
  loai_mime: string;
  che_do_truy_cap: 'cong_khai' | 'rieng_tu';
  trang_thai_kiem_duyet: string;
  /** Điểm nhạy cảm do AI chấm, từ 0 đến 1. */
  diem_toi_da: number | null;
  ma_ly_do: string | null;
  moc_thoi_gian_gan_co: string | null;
  co_khieu_nai_mo: boolean;
  muc_uu_tien: 'high' | 'normal';
  ngay_tao: string;
};

export type LichSuKiemDuyet = {
  id: string;
  model_version: string;
  diem_toi_da: number;
  ma_ly_do: string | null;
  quyet_dinh: string;
  nguoi_duyet_id: string | null;
  ghi_chu: string | null;
  ngay_duyet: string;
};

export type ChiTietKiemDuyet = {
  file_id: string;
  nguoi_tai_len_id: string;
  nguoi_tai_len_ten: string | null;
  muc_dich: string | null;
  loai_mime: string;
  kich_thuoc_byte: number;
  che_do_truy_cap: 'cong_khai' | 'rieng_tu';
  trang_thai_kiem_duyet: string;
  ma_ly_do: string | null;
  thoi_luong_giay: number | null;
  /** Liên kết sống ba phút; `null` khi kho lưu trữ không cấp được. */
  preview_url: string | null;
  khieu_nai_ly_do: string | null;
  lich_su_ket_qua: LichSuKiemDuyet[];
};

/** Khớp `hanh_dong` của `POST /kiem-duyet/{id}/quyet-dinh`. */
export type HanhDongKiemDuyet = 'APPROVE' | 'REJECT' | 'HIDE' | 'RESTORE';

export type QuyetDinhInput = { fileId: string; hanh_dong: HanhDongKiemDuyet; ghi_chu?: string };
