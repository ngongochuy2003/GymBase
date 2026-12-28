import * as Linking from 'expo-linking';
export { useFileUrl } from '@/shared/components/user-avatar';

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
