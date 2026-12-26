import { ApiError } from '../api/api-error';
import type { AuthTransport } from '../api/client';
import type { SessionMarker } from './session-marker';
import type { AuthResult } from './types';

type Deps = {
  marker: SessionMarker;
  /** Đổi cookie refresh token lấy access token mới (gọi API, không qua interceptor). */
  refresh(): Promise<AuthResult>;
  /** Tên khóa dùng chung giữa các tab của một app, để chỉ một tab xoay refresh token tại một thời điểm. */
  lockName: string;
};

/** Chạy `task` độc quyền giữa các tab (Web Locks); trình duyệt không hỗ trợ thì chạy thẳng. */
const withTabLock = <T>(name: string, task: () => Promise<T>): Promise<T> =>
  typeof navigator !== 'undefined' && navigator.locks
    ? (navigator.locks.request(name, task) as Promise<T>)
    : task();

/**
 * Giữ access token của phiên và cung cấp `AuthTransport` cho `createApiClient`.
 *
 * - Access token chỉ nằm trong bộ nhớ của tab; tải lại trang thì đổi cookie lấy cái mới.
 * - Refresh token nằm trong cookie `HttpOnly` do server đặt, mã ở đây không bao giờ thấy nó. Server xoay
 *   vòng cookie mỗi lần dùng nên việc đổi được khóa giữa các tab: không tab nào gửi lại cookie đã bị thay.
 * - Server từ chối cookie (401) thì xóa phiên; lỗi khác (mất mạng) giữ nguyên và ném lỗi lên.
 */
export function createAuthTransport({ marker, refresh, lockName }: Deps) {
  let accessToken: string | null = null;
  let onSignedOut: () => void = () => {};
  let refreshTask: Promise<string | null> | undefined;

  const clear = () => {
    accessToken = null;
    marker.clear();
  };

  const save = (result: Pick<AuthResult, 'access_token'>) => {
    marker.set();
    accessToken = result.access_token;
  };

  const doRefresh = () =>
    withTabLock(lockName, async () => {
      // Tab khác có thể vừa đăng xuất trong lúc chờ khóa.
      if (!marker.exists()) {
        accessToken = null;
        return null;
      }
      try {
        const result = await refresh();
        save(result);
        return result.access_token;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          clear();
          return null;
        }
        throw error;
      }
    });

  // Nhiều request cùng 401 trong một tab chỉ đổi token một lần.
  const refreshOnce = () => {
    refreshTask ??= doRefresh().finally(() => {
      refreshTask = undefined;
    });
    return refreshTask;
  };

  const transport: AuthTransport = {
    async getAccessToken() {
      return accessToken ?? (marker.exists() ? refreshOnce() : null);
    },
    refresh: refreshOnce,
    async onUnauthorized() {
      clear();
      onSignedOut();
    },
  };

  return {
    transport,
    save,
    clear,
    /** Có thể còn cookie phiên, tức đáng thử khôi phục. */
    hasSession: () => marker.exists(),
    /**
     * Đăng ký hàm gọi khi phiên mất ngoài ý muốn (server thu hồi, hoặc đăng xuất ở tab khác).
     * Trả hàm hủy đăng ký.
     */
    onSignedOut(callback: () => void) {
      onSignedOut = callback;
      const unsubscribe = marker.onCleared(() => {
        accessToken = null;
        callback();
      });
      return () => {
        onSignedOut = () => {};
        unsubscribe();
      };
    },
  };
}

export type AuthTokens = Omit<ReturnType<typeof createAuthTransport>, 'transport'>;
