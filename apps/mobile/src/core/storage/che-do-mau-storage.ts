import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const KHOA = 'gymbase.che_do_mau';

export type CheDoMau = 'light' | 'dark';

/** Lựa chọn trong lần chạy này; kho của máy lỗi thì vẫn giữ được tới khi tắt app. */
let vuaChon: CheDoMau | null = null;

/** Chế độ sáng/tối người dùng đã chọn tay trên máy này. Đọc đồng bộ để app mở lên đúng màu ngay, không chớp sáng. */
export const cheDoMauStorage = {
  /** `null` khi chưa từng chọn: theo hệ thống. */
  doc(): CheDoMau | null {
    if (vuaChon) return vuaChon;
    try {
      const raw =
        Platform.OS === 'web' ? window.localStorage.getItem(KHOA) : SecureStore.getItem(KHOA);
      return raw === 'light' || raw === 'dark' ? raw : null;
    } catch {
      return null;
    }
  },

  async ghi(cheDo: CheDoMau): Promise<void> {
    vuaChon = cheDo;
    try {
      if (Platform.OS === 'web') window.localStorage.setItem(KHOA, cheDo);
      else await SecureStore.setItemAsync(KHOA, cheDo);
    } catch {
      // Không lưu được thì lần mở sau theo hệ thống.
    }
  },
};
