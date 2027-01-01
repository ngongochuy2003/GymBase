import * as SecureStore from 'expo-secure-store';
import { layNotificationAdapter, type NotificationAdapter } from './notification-adapter';

/** Có giá trị khi máy đã đăng xuất mà push token chưa hủy được. */
const KEY = 'gymbase.push.cho-huy';

/**
 * Hủy push token của máy và dọn khay, dùng khi đăng xuất mà không báo được server gỡ thiết bị: token cũ hết hiệu lực thì
 * thông báo của người vừa đăng xuất không tới máy nữa. Mất mạng thì chưa hủy được, ghi nhớ để `huyPushConNoAsync` làm lại.
 */
export async function ngungNhanPushAsync(
  adapter: NotificationAdapter | null = layNotificationAdapter(),
): Promise<void> {
  if (!adapter?.unregisterForNotificationsAsync) return;
  await SecureStore.setItemAsync(KEY, '1').catch(() => undefined);
  await huyPushConNoAsync(adapter);
}

/** Làm lại việc hủy còn dang dở của lần đăng xuất trước; trả `true` khi không còn gì phải hủy. */
export async function huyPushConNoAsync(
  adapter: NotificationAdapter | null = layNotificationAdapter(),
): Promise<boolean> {
  if (!adapter?.unregisterForNotificationsAsync) return true;
  if (!(await SecureStore.getItemAsync(KEY).catch(() => null))) return true;
  try {
    await adapter.unregisterForNotificationsAsync();
    // Thông báo tới trong lúc chờ mạng cũng là của người đã đăng xuất.
    await donKhayAsync(adapter);
    await quenHuyPushAsync();
    return true;
  } catch {
    return false;
  }
}

/** Có người đăng nhập: server chuyển token sang tài khoản mới nên không cần hủy nữa. */
export async function quenHuyPushAsync(): Promise<void> {
  await SecureStore.deleteItemAsync(KEY).catch(() => undefined);
}

/** Gỡ mọi thông báo của app khỏi khay: máy dùng chung không để lại tin nhắn của người vừa đăng xuất. */
export async function donKhayAsync(
  adapter: NotificationAdapter | null = layNotificationAdapter(),
): Promise<void> {
  await adapter?.dismissAllNotificationsAsync?.().catch(() => undefined);
}
