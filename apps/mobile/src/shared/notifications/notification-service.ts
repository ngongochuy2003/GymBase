import { Platform } from 'react-native';
import { thongBaoTuPhanHoi } from './dieu-huong';
import {
  layNotificationAdapter,
  type NotificationAdapter,
  type PhanHoiThongBao,
} from './notification-adapter';
import { laHoiThoaiDangMo } from './hoi-thoai-dang-mo';
import { LOAI_THONG_BAO, type LoaiThongBao } from './notification.types';

/**
 * Mức quan trọng của kênh, theo `AndroidImportance` của expo-notifications (thang riêng của thư viện, không phải số của
 * Android): HIGH hiện banner, DEFAULT chỉ kêu và vào khay.
 */
const HIGH = 6;
const MAC_DINH = 5;

/**
 * Android không cho app đổi mức của kênh đã tạo, nên đổi mức thì phải tăng số bản này (và `defaultChannel` trong app.json,
 * `channel_id` ở server); kênh các bản trước được xóa lúc vào app.
 */
const BAN_KENH = 'v2';

/** Id kênh Android của một loại thông báo; server đặt `channel_id` của push theo cùng quy tắc. */
export const idKenhAndroid = (loai: LoaiThongBao) => `${loai}_${BAN_KENH}`;

/** Mỗi loại thông báo là một kênh Android, để người dùng chỉnh được từng loại trong cài đặt hệ thống (ADR-2, quyết định 19). */
export const KENH_ANDROID: Record<LoaiThongBao, { name: string; importance: number; vibrationPattern?: number[] }> = {
  tin_nhan: { name: 'Tin nhắn', importance: HIGH, vibrationPattern: [0, 250, 250, 250] },
  nhac_tap: { name: 'Nhắc tập', importance: HIGH, vibrationPattern: [0, 500, 250, 500] },
  nhac_an: { name: 'Nhắc ăn', importance: HIGH, vibrationPattern: [0, 500, 250, 500] },
  danh_gia: { name: 'Đánh giá', importance: MAC_DINH },
  loi_moi_lo_trinh: { name: 'Lời mời lộ trình', importance: MAC_DINH },
  check_in: { name: 'Check-in', importance: MAC_DINH },
  nhac_can_nang: { name: 'Nhắc cân', importance: HIGH, vibrationPattern: [0, 500, 250, 500] },
  nhac_anh_co_the: { name: 'Nhắc chụp ảnh cơ thể', importance: HIGH, vibrationPattern: [0, 500, 250, 500] },
  cap_nhat_lo_trinh: { name: 'Cập nhật lộ trình', importance: MAC_DINH },
  xac_minh_pt: { name: 'Xác minh PT', importance: MAC_DINH },
  he_thong: { name: 'Thông báo từ GymBase', importance: MAC_DINH },
  loi_moi_ket_ban: { name: 'Lời mời kết bạn', importance: MAC_DINH },
  chap_nhan_ket_ban: { name: 'Chấp nhận kết bạn', importance: MAC_DINH },
};

/**
 * Cài cách hiện thông báo khi app đang mở và tạo kênh trên Android. Gọi một lần khi vào app.
 * Không đặt `sound`: bỏ khóa này thì Android dùng âm mặc định; chuỗi 'default' bị coi là tên file âm thanh tùy chỉnh.
 */
export async function setupNotificationChannelsAsync(
  adapter: NotificationAdapter | null = layNotificationAdapter(),
  os: string = Platform.OS,
): Promise<void> {
  if (!adapter) return;

  adapter.setNotificationHandler({
    handleNotification: async (thongBao?: PhanHoiThongBao['notification']) => {
      // Tin của chính khung chat đang mở đã hiện ngay trên màn hình: không báo thêm.
      const hien = !laHoiThoaiDangMo(thongBaoTuPhanHoi({ notification: thongBao }));
      return {
        shouldShowBanner: hien,
        shouldShowList: hien,
        shouldPlaySound: hien,
        shouldSetBadge: false,
      };
    },
  });

  if (os !== 'android') return;
  for (const loai of LOAI_THONG_BAO) {
    const kenh = KENH_ANDROID[loai];
    await adapter.setNotificationChannelAsync(idKenhAndroid(loai), {
      name: kenh.name,
      importance: kenh.importance,
      lockscreenVisibility: 1, // PUBLIC: nội dung push đã trung tính (ADR-2, quyết định 7)
      enableVibrate: true,
      ...(kenh.vibrationPattern ? { vibrationPattern: kenh.vibrationPattern } : {}),
    });
    // Kênh của bản đầu có id là chính tên loại, mức ưu tiên sai.
    await adapter.deleteNotificationChannelAsync?.(loai).catch(() => undefined);
  }
}

/**
 * Xin quyền hiện thông báo của hệ điều hành (Android 13+ và iOS). Đã có quyền thì không hỏi lại; người dùng đã từ chối hẳn
 * thì không hỏi nữa. Trả `true` khi đang có quyền.
 */
export async function xinQuyenThongBaoAsync(
  adapter: NotificationAdapter | null = layNotificationAdapter(),
): Promise<boolean> {
  if (!adapter) return false;

  const hienTai = await adapter.getPermissionsAsync();
  if (hienTai.granted) return true;
  if (hienTai.canAskAgain === false) return false;

  const ketQua = await adapter.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: true, allowSound: true },
  });
  return ketQua.granted;
}
