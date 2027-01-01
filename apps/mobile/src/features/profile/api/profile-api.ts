import { ApiError } from '@/core/api/api-error';
import { getMobClient } from '@/core/api/mobile-client';
import { ghiNhoThongTinAnh, resolveMediaUrl, type ImageMeta } from '@/shared/file';

/**
 * Body của `PUT /api/v1/mob/ho-so` (docs/api/ho-so.md). Khối nào có tùy vai trò: `hoc_vien` gửi khối học viên, `pt` gửi khối
 * PT, `ca_hai` gửi cả hai.
 */
export type HoSoLuuInput = {
  loai_nguoi_dung: string;
  ten_hien_thi: string;
  /** `yyyy-MM-dd`; bỏ trống thì không gửi. */
  ngay_sinh?: string;
  gioi_tinh?: string;
  /** Mã phường/xã, hoặc mã tỉnh/thành nếu không chọn phường/xã. */
  khu_vuc_hoat_dong?: string;
  /** `file_id` ảnh đại diện đã tải lên; bỏ trống thì giữ ảnh đang có. */
  anh_dai_dien_tep_tin_id?: string;
  ten_nguoi_dung?: string;
  hinh_thuc_huan_luyen?: 'online' | 'offline' | 'ca_hai';
  anh_bia_tep_tin_id?: string;
  lien_ket?: string;
  cong_khai_chi_so?: boolean;
  che_do_hien_thi?: 'cong_khai' | 'ban_be' | 'rieng_tu';
  cho_phep_ket_ban?: boolean;
  cho_phep_theo_doi?: boolean;
  // Khối học viên.
  muc_tieu_tap_luyen?: string;
  trinh_do_tap?: string;
  chieu_cao_cm?: number;
  can_nang_kg?: number;
  // Khối PT.
  chuyen_mon?: string[];
  so_nam_kinh_nghiem?: number;
  gioi_thieu?: string;
  /** `file_id` của chứng chỉ PDF đã tải lên; bỏ trống thì hồ sơ không có chứng chỉ (chứng chỉ đang có bị gỡ). */
  chung_chi_tep_tin_id?: string;
  /** Danh sách chứng chỉ & thành tích của PT lưu dạng JSON trong DB. */
  chung_chi_thanh_tich?: ChungChiThanhTichItem[];
};

/** Một mục chứng chỉ hoặc thành tích trên hồ sơ PT. */
export type ChungChiThanhTichItem = {
  id: string;
  ten: string;
  noi_cap: string;
  nam?: string | null;
  tep_tin_id?: string | null;
};

/** Chứng chỉ PT (tệp PDF riêng tư) đang gắn vào hồ sơ. */
export type ChungChiPt = {
  file_id: string;
  ten_tep: string;
  kich_thuoc_byte: number;
};

/** Hồ sơ của chính chủ do API trả về. */
export type HoSo = {
  loai_nguoi_dung: string;
  ten_hien_thi: string;
  ngay_sinh: string | null;
  gioi_tinh: string | null;
  trinh_do_tap: string | null;
  muc_tieu_tap_luyen: string | null;
  khu_vuc_hoat_dong: string | null;
  chuyen_mon: string[] | null;
  so_nam_kinh_nghiem: number | null;
  gioi_thieu: string | null;
  trang_thai_xac_minh: string;
  /** Lý do Admin từ chối hoặc thu hồi xác minh; lưu lại hồ sơ thì hồ sơ được gửi duyệt lại. */
  ly_do_tu_choi?: string | null;
  chi_so_co_the: {
    ngay_do: string;
    chieu_cao_cm: number | null;
    can_nang_kg: number | null;
  } | null;
  chung_chi: ChungChiPt | null;
  ten_nguoi_dung?: string | null;
  hinh_thuc_huan_luyen?: 'online' | 'offline' | 'ca_hai' | null;
  anh_dai_dien_tep_tin_id?: string | null;
  anh_bia_tep_tin_id?: string | null;
  lien_ket?: string | null;
  cong_khai_chi_so?: boolean;
  che_do_hien_thi?: 'cong_khai' | 'ban_be' | 'rieng_tu';
  cho_phep_ket_ban?: boolean;
  cho_phep_theo_doi?: boolean;
  chung_chi_thanh_tich?: ChungChiThanhTichItem[] | null;
  khu_vuc_cap_tren?: string | null;
};

export type TienDoHoSo = {
  can_nang_hien_tai_kg: number | null;
  chenh_lech_can_nang_kg: number | null;
  so_lan_do: number;
  so_tuan_theo_doi: number;
};

export type BaiVietHoSoItem = {
  id: string;
  noi_dung?: string | null;
  chu_de?: string | null;
  hinh_anh_urls?: string[];
  hinh_anh_meta?: ImageMeta[] | null;
  so_luot_thich?: number;
  so_binh_luan?: number;
  da_thich?: boolean;
  ngay_dang?: string | null;
  ngay_tao: string;
};

/** Hồ sơ công khai khi xem trang cá nhân (chính chủ hoặc người khác). */
export type HoSoCongKhai = {
  tai_khoan_id: string;
  la_chinh_chu: boolean;
  loai_nguoi_dung: 'hoc_vien' | 'pt' | 'ca_hai';
  view_hien_thi: 'pt' | 'hoc_vien';
  ten_hien_thi: string;
  ten_nguoi_dung: string | null;
  gioi_thieu: string | null;
  khu_vuc_hoat_dong: string | null;
  ten_khu_vuc?: string | null;
  anh_dai_dien_tep_tin_id: string | null;
  anh_bia_tep_tin_id: string | null;
  lien_ket: string | null;
  chuyen_mon: string[] | null;
  so_nam_kinh_nghiem: number | null;
  hinh_thuc_huan_luyen: 'online' | 'offline' | 'ca_hai' | null;
  trang_thai_xac_minh: string;
  /** Chỉ có khi chính chủ xem hồ sơ của mình. */
  ly_do_tu_choi?: string | null;
  trinh_do_tap: string | null;
  muc_tieu_tap_luyen: string | null;
  cong_khai_chi_so: boolean;
  chi_so_co_the: {
    ngay_do: string;
    chieu_cao_cm: number | null;
    can_nang_kg: number | null;
  } | null;
  so_ban_be: number;
  so_dang_theo_doi: number;
  so_nguoi_theo_doi: number;
  chung_chi_thanh_tich?: ChungChiThanhTichItem[] | null;
  so_bai_viet?: number;
  tien_do?: TienDoHoSo | null;
};

/** Tài khoản đã đăng ký nhưng chưa thiết lập hồ sơ (bấm "Bỏ qua" ở onboarding): API trả 404 kèm mã này. */
export const laChuaCoHoSo = (error: unknown) =>
  error instanceof ApiError && error.code === 'PROFILE_NOT_FOUND';

/** Endpoint `/api/v1/mob/ho-so`: một lần lưu ghi cả hồ sơ lẫn chỉ số cơ thể trong một transaction. */
export const profileApi = {
  /** Hồ sơ hiện tại; chưa thiết lập thì lỗi `PROFILE_NOT_FOUND` (404). */
  async get(): Promise<HoSo> {
    const { data } = await getMobClient().get<HoSo>('/ho-so');
    return data;
  },
  async getCongKhai(taiKhoanId: string): Promise<HoSoCongKhai> {
    const { data } = await getMobClient().get<HoSoCongKhai>(`/ho-so/${taiKhoanId}`);
    return data;
  },
  async getBaiVietCuaTaiKhoan(taiKhoanId: string, limit = 20): Promise<BaiVietHoSoItem[]> {
    const { data } = await getMobClient().get<BaiVietHoSoItem[]>(
      `/baiviet/cua-tai-khoan/${taiKhoanId}`,
      { params: { limit } },
    );
    // Ghi nhớ file_id và blurhash để RemoteImage ăn disk cache (expo-image) tức thì, không tải lại khi URL ký đổi.
    for (const item of data) {
      item.hinh_anh_urls?.forEach((url, index) => {
        const resolved = resolveMediaUrl(url);
        const meta = item.hinh_anh_meta?.[index];
        if (resolved && meta) {
          ghiNhoThongTinAnh(resolved, meta);
        }
      });
    }
    return data;
  },
  async save(input: HoSoLuuInput): Promise<HoSo> {
    const { data } = await getMobClient().put<HoSo>('/ho-so', input);
    return data;
  },
};
