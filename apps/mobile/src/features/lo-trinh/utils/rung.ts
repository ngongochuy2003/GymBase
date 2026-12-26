/**
 * Rung nhẹ khi kéo thả buổi tập. `expo-haptics` là module native: bản dev client dựng trước khi thêm nó sẽ không có,
 * nên nạp lười và nuốt lỗi để thiếu module thì chỉ mất rung chứ không sập màn.
 */
type Haptics = typeof import('expo-haptics');

let module: Haptics | null | undefined;
function nap(): Haptics | null {
  if (module === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      module = require('expo-haptics') as Haptics;
    } catch {
      module = null;
    }
  }
  return module;
}

const lam = (viec: (h: Haptics) => Promise<void>) => {
  try {
    void viec(nap() as Haptics)?.catch?.(() => undefined);
  } catch {
    // Không có module hoặc máy không hỗ trợ rung: bỏ qua.
  }
};

export const rung = {
  /** Nhấc buổi lên (nhấn giữ đủ lâu). */
  nhac: () => lam((h) => h.impactAsync(h.ImpactFeedbackStyle.Medium)),
  /** Kéo vào một ô đích hợp lệ khác. */
  vaoO: () => lam((h) => h.selectionAsync()),
  /** Thả vào ô hợp lệ, đã gửi yêu cầu dời. */
  tha: () => lam((h) => h.notificationAsync(h.NotificationFeedbackType.Success)),
  /** Thả không được hoặc bị từ chối. */
  tuChoi: () => lam((h) => h.notificationAsync(h.NotificationFeedbackType.Error)),
};
