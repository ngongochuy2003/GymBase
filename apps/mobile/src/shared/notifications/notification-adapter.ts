/** Kết quả của `getPermissionsAsync` và `requestPermissionsAsync`; chỉ phần app dùng. */
export interface NotificationPermission {
  granted: boolean;
  canAskAgain?: boolean;
}

export interface NotificationSubscription {
  remove(): void;
}

/** Một thông báo đã lên lịch trên máy; chỉ phần app đọc lại. */
export interface ScheduledNotification {
  identifier: string;
  content: { data?: Record<string, unknown> | null };
}

/** Một thông báo đang nằm trong khay của máy; chỉ phần app đọc. */
export interface ThongBaoDangHien {
  request: ScheduledNotification;
}

/** Lần người dùng bấm vào một thông báo; chỉ phần app đọc: dữ liệu kèm theo (push của server có `loai_thong_bao`, `loai_doi_tuong`, `doi_tuong_id`). */
export interface PhanHoiThongBao {
  notification?: {
    request?: { identifier?: string; content?: { data?: Record<string, unknown> | null } };
  };
}

/** Phần của `expo-notifications` mà app dùng. Tách ra để test bằng bản giả và để web, Jest không cần module native. */
export interface NotificationAdapter {
  setNotificationHandler(handler: Record<string, unknown> | null): void;
  setNotificationChannelAsync(channelId: string, channel: Record<string, unknown>): Promise<unknown>;
  /** Chỉ có trên Android. */
  deleteNotificationChannelAsync?(channelId: string): Promise<void>;
  getPermissionsAsync(): Promise<NotificationPermission>;
  requestPermissionsAsync(permissions?: Record<string, unknown>): Promise<NotificationPermission>;
  getDevicePushTokenAsync(): Promise<{ type: string; data: unknown }>;
  addPushTokenListener(listener: (token: { data: unknown }) => void): NotificationSubscription;
  addNotificationReceivedListener(listener: () => void): NotificationSubscription;
  addNotificationResponseReceivedListener(
    listener: (phanHoi: PhanHoiThongBao) => void,
  ): NotificationSubscription;
  /** Thông báo người dùng vừa bấm để mở app từ trạng thái tắt hẳn; `null` khi mở app theo cách khác. */
  getLastNotificationResponseAsync?(): Promise<PhanHoiThongBao | null>;
  scheduleNotificationAsync(request: Record<string, unknown>): Promise<string>;
  getAllScheduledNotificationsAsync(): Promise<ScheduledNotification[]>;
  cancelScheduledNotificationAsync(identifier: string): Promise<void>;
  /** Thông báo đang nằm trong khay; web không có. */
  getPresentedNotificationsAsync?(): Promise<ThongBaoDangHien[]>;
  dismissNotificationAsync?(identifier: string): Promise<void>;
  dismissAllNotificationsAsync?(): Promise<void>;
  /** Hủy push token của máy; cần mạng. */
  unregisterForNotificationsAsync?(): Promise<void>;
  /** Chỉ có trên Android 12 trở lên; nền tảng khác thiếu hàm hoặc ném lỗi. */
  getExactAlarmPermissionsAsync?(): Promise<{ granted: boolean }>;
  requestExactAlarmPermissionsAsync?(): Promise<{ granted: boolean }>;
}

let adapter: NotificationAdapter | null | undefined;

/** Adapter thật (`expo-notifications`); `null` khi module không nạp được (Jest, môi trường không có native). */
export function layNotificationAdapter(): NotificationAdapter | null {
  if (adapter === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      adapter = require('expo-notifications') as NotificationAdapter;
    } catch {
      adapter = null;
    }
  }
  return adapter;
}

/** Chỉ cho test: thay adapter, hoặc `undefined` để nạp lại adapter thật. */
export function datNotificationAdapterChoTest(value: NotificationAdapter | null | undefined): void {
  adapter = value;
}
