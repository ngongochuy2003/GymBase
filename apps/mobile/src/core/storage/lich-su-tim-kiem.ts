import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const KHOA = 'gymbase.lich_su_tim_kiem';
export const SO_MUC_TOI_DA = 10;

export type MucLichSu =
  | { loai: 'tu_khoa'; tuKhoa: string }
  | { loai: 'nguoi'; taiKhoanId: string; ten: string; tenNguoiDung?: string | null };

export const khoaMuc = (muc: MucLichSu) =>
  muc.loai === 'nguoi' ? `nguoi:${muc.taiKhoanId}` : `tu:${muc.tuKhoa.toLowerCase()}`;

const laWeb = () => Platform.OS === 'web';

async function doc(): Promise<{ taiKhoanId: string; muc: MucLichSu[] } | null> {
  try {
    const raw = laWeb() ? window.localStorage.getItem(KHOA) : await SecureStore.getItemAsync(KHOA);
    return raw ? (JSON.parse(raw) as { taiKhoanId: string; muc: MucLichSu[] }) : null;
  } catch {
    return null;
  }
}

/**
 * Lịch sử tìm kiếm lưu trên máy. Máy chỉ giữ của một tài khoản: tài khoản khác đọc ra rỗng, đăng xuất thì xóa.
 */
export const lichSuTimKiem = {
  async doc(taiKhoanId: string): Promise<MucLichSu[]> {
    const daLuu = await doc();
    return daLuu?.taiKhoanId === taiKhoanId && Array.isArray(daLuu.muc) ? daLuu.muc : [];
  },

  async ghi(taiKhoanId: string, muc: MucLichSu[]): Promise<void> {
    const raw = JSON.stringify({ taiKhoanId, muc: muc.slice(0, SO_MUC_TOI_DA) });
    try {
      if (laWeb()) window.localStorage.setItem(KHOA, raw);
      else await SecureStore.setItemAsync(KHOA, raw);
    } catch {
      // Không lưu được lịch sử thì vẫn tìm bình thường.
    }
  },

  async xoaHet(): Promise<void> {
    try {
      if (laWeb()) window.localStorage.removeItem(KHOA);
      else await SecureStore.deleteItemAsync(KHOA);
    } catch {
      // Bản ghi còn lại chỉ đọc được bằng đúng tài khoản cũ.
    }
  },
};
