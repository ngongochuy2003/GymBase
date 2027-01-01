import { layNotificationAdapter, type ScheduledNotification } from './notification-adapter';

/** Gỡ khỏi khay các thông báo thỏa `canGo`. Không dọn được thì thông báo chỉ nằm lại trong khay. */
async function goKhoiKhayAsync(
  canGo: (thongBao: ScheduledNotification) => boolean,
  adapter: ReturnType<typeof layNotificationAdapter>,
): Promise<void> {
  if (!adapter?.getPresentedNotificationsAsync || !adapter.dismissNotificationAsync) return;
  try {
    const dangHien = await adapter.getPresentedNotificationsAsync();
    const canDon = dangHien.map(({ request }) => request).filter(canGo);
    await Promise.all(
      canDon.map(({ identifier }) => adapter.dismissNotificationAsync?.(identifier)),
    );
  } catch {
    // Máy không cho đọc khay.
  }
}

/**
 * Dọn khỏi khay các thông báo tin nhắn của một hội thoại khi người dùng đã đọc nó trong app. Thông báo hiện lúc app ở nền
 * không giữ dữ liệu kèm theo, chỉ nhận ra được qua mã (chứa khóa gộp `tin_nhan:<hội thoại>` của server).
 */
export const donThongBaoHoiThoaiAsync = (hoiThoaiId: string, adapter = layNotificationAdapter()) =>
  goKhoiKhayAsync(
    ({ identifier, content }) =>
      identifier.includes(hoiThoaiId) || content?.data?.doi_tuong_id === hoiThoaiId,
    adapter,
  );

/** Dấu của thông báo trong hộp thư ở mã thông báo hiện lúc app ở nền: server đặt tag `thong_bao:<mã>`. */
const DAU_HOP_THU = /thong_bao(:|%3A)/i;

/**
 * Dọn khỏi khay thông báo vừa đọc trong hộp thư; không truyền mã là đã đọc tất cả. Tin nhắn và nhắc giờ đặt trên máy không
 * thuộc hộp thư nên "đọc tất cả" không đụng tới.
 */
export const donThongBaoDaDocAsync = (thongBaoId?: string, adapter = layNotificationAdapter()) =>
  goKhoiKhayAsync(
    ({ identifier, content }) =>
      thongBaoId
        ? identifier.includes(thongBaoId) || content?.data?.thong_bao_id === thongBaoId
        : DAU_HOP_THU.test(identifier) ||
          (Boolean(content?.data?.thong_bao_id) && content?.data?.loai_thong_bao !== 'tin_nhan'),
    adapter,
  );
