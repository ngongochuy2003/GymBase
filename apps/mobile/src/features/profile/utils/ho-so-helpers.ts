import { useQueryClient } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { useFileUrl } from '@/shared/components/user-avatar';
import type { UrlTep } from '@/shared/file/file-url';

export { useFileUrl };

/** Tham số `muc` của màn chỉnh sửa hồ sơ: mở thẳng khối chứng chỉ. */
export const MUC_CHUNG_CHI = 'chung-chi';

/** URL đọc của một tệp và tệp đó có phải ảnh không. Loại tệp nằm cùng cache với URL nên không tốn thêm request. */
export function useTepXem(fileId?: string | null): { url: string | undefined; laAnh: boolean } {
  const url = useFileUrl(fileId);
  const mime = useQueryClient().getQueryData<UrlTep>(['file-url', fileId])?.mime;
  return { url, laAnh: !mime || mime.startsWith('image/') };
}

export type LienKetHoSo = {
  instagram: string;
  tiktok: string;
  website: string;
};

export const TEN_CHUYEN_MON_MAC_DINH: Record<string, string> = {
  tang_co: 'Tăng cơ',
  giam_mo: 'Giảm mỡ',
  giu_dang: 'Giữ dáng',
  cai_thien_voc_dang: 'Cải thiện vóc dáng',
  tang_can: 'Tăng cân',
  giam_can: 'Giảm cân',
  tang_giam_can: 'Tăng/giảm cân',
  suc_ben: 'Sức bền',
  phuc_hoi: 'Phục hồi',
  phuc_hoi_chuc_nang: 'Phục hồi chức năng',
  dinh_duong: 'Dinh dưỡng',
  khac: 'Khác',
};

/** Đọc JSON liên kết (`{ instagram, tiktok, website }`) hoặc fallback chuỗi URL cũ. */
export function parseLienKet(raw?: string | null): LienKetHoSo {
  const empty: LienKetHoSo = { instagram: '', tiktok: '', website: '' };
  const trimmed = raw?.trim();
  if (!trimmed) return empty;
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as Partial<LienKetHoSo>;
      return {
        instagram: typeof parsed.instagram === 'string' ? parsed.instagram : '',
        tiktok: typeof parsed.tiktok === 'string' ? parsed.tiktok : '',
        website: typeof parsed.website === 'string' ? parsed.website : '',
      };
    } catch {
      return empty;
    }
  }
  return { ...empty, website: trimmed };
}

/**
 * Địa chỉ website người dùng gõ, thêm `https://` khi thiếu. Để trống trả chuỗi rỗng, không phải địa chỉ web trả `null`.
 */
export function chuanHoaWebsite(text: string): string | null {
  const gon = text.trim();
  if (!gon) return '';
  const url = /^[a-z][a-z\d+.-]*:\/\//i.test(gon) ? gon : `https://${gon}`;
  return /^https?:\/\/[^\s/?#.]+(\.[^\s/?#.]+)+([/?#]\S*)?$/i.test(url) ? url : null;
}

const NAM_CAP_NHO_NHAT = 1950;

/** Câu lỗi của ô năm cấp chứng chỉ (không bắt buộc); `undefined` khi hợp lệ. */
export function loiNamCap(text: string, namHienTai: number): string | undefined {
  const nam = text.trim();
  if (!nam) return undefined;
  const hopLe = /^\d{4}$/.test(nam) && Number(nam) >= NAM_CAP_NHO_NHAT && Number(nam) <= namHienTai;
  return hopLe ? undefined : `Năm cấp phải từ ${NAM_CAP_NHO_NHAT} đến ${namHienTai}.`;
}

/** Chuyển đối tượng liên kết thành JSON lưu DB; trả `undefined` nếu cả 3 ô đều rỗng. */
export function serializeLienKet(lk: LienKetHoSo): string | undefined {
  const clean: LienKetHoSo = {
    instagram: lk.instagram.trim(),
    tiktok: lk.tiktok.trim(),
    website: lk.website.trim(),
  };
  if (!clean.instagram && !clean.tiktok && !clean.website) return undefined;
  return JSON.stringify(clean);
}

/** Link mở hồ sơ trong app (`gymbase://ho-so?taiKhoanId=...`). */
export function buildProfileLink(taiKhoanId: string): string {
  return Linking.createURL('/ho-so', { queryParams: { taiKhoanId } });
}
