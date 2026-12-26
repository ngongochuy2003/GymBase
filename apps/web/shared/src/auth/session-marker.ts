/**
 * Dấu "trình duyệt này đang có phiên", dùng chung giữa các tab. Không phải bí mật: refresh token nằm trong cookie
 * `HttpOnly` mà JavaScript không đọc được, nên cần dấu này để biết có đáng gọi `/auth/refresh` lúc mở trang không.
 */
export type SessionMarker = {
  exists(): boolean;
  set(): void;
  clear(): void;
  /** Báo khi tab khác của cùng app đăng xuất; trả hàm hủy đăng ký. */
  onCleared(listener: () => void): () => void;
};

/** Trình duyệt chặn storage thì coi như có thể có phiên: hỏi server thay vì bắt đăng nhập lại. */
export function createSessionMarker(key: string): SessionMarker {
  const guard = <T>(action: () => T, fallback: T): T => {
    try {
      return action();
    } catch {
      return fallback;
    }
  };
  return {
    exists: () => guard(() => window.localStorage.getItem(key) !== null, true),
    set: () => guard(() => window.localStorage.setItem(key, '1'), undefined),
    clear: () => guard(() => window.localStorage.removeItem(key), undefined),
    onCleared(listener) {
      const onStorage = (event: StorageEvent) => {
        // `key` null là tab khác gọi `localStorage.clear()`.
        if (event.key === null || (event.key === key && event.newValue === null)) listener();
      };
      window.addEventListener('storage', onStorage);
      return () => window.removeEventListener('storage', onStorage);
    },
  };
}
