import { Linking, Platform } from 'react-native';
import * as Application from 'expo-application';

/**
 * Hãng Android tắt sẵn biểu ngữ, màn hình khóa (và cả chuông, rung) của app mới cài, dù kênh thông báo đã ở mức cao. Android
 * không cho app đọc hay bật các công tắc đó, nên chỉ nhận ra được theo hãng.
 */
const HANG_TAT_SAN_BIEU_NGU = [
  'oppo',
  'realme',
  'oneplus',
  'xiaomi',
  'redmi',
  'poco',
  'vivo',
  'iqoo',
  'huawei',
  'honor',
];

/** Máy của hãng tắt sẵn biểu ngữ, màn hình khóa và tự khởi chạy của app mới cài. */
export function laHangTatSanBieuNgu(): boolean {
  const { Manufacturer } = Platform.constants as { Manufacturer?: string };
  return HANG_TAT_SAN_BIEU_NGU.includes(Manufacturer?.trim().toLowerCase() ?? '');
}

/** Mở trang thông báo của GymBase trong cài đặt hệ thống; máy không có trang đó thì mở trang thông tin ứng dụng. */
export async function moCaiDatThongBaoHeThongAsync(): Promise<void> {
  if (Platform.OS === 'android' && Application.applicationId) {
    try {
      await Linking.sendIntent('android.settings.APP_NOTIFICATION_SETTINGS', [
        { key: 'android.provider.extra.APP_PACKAGE', value: Application.applicationId },
      ]);
      return;
    } catch {
      // Hãng bỏ trang này: dùng trang thông tin ứng dụng bên dưới.
    }
  }
  await Linking.openSettings();
}
