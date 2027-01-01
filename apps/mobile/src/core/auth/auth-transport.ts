import { ApiError, maKhangCaoCua } from '../api/api-error';
import type { AuthTransport } from '../api/client';
import type { Tokens } from '../storage/token-storage';
import type { AuthResult } from './types';

export type TokenStore = {
  read(): Promise<Tokens | null>;
  write(tokens: Tokens): Promise<void>;
  clear(): Promise<void>;
};

type Deps = {
  storage: TokenStore;
  /** Đổi refresh token lấy cặp token mới (gọi API, không qua interceptor). */
  refresh(refreshToken: string): Promise<AuthResult>;
};

/**
 * Giữ token trong bộ nhớ (đọc SecureStore một lần) và cung cấp `AuthTransport` cho `createApiClient`.
 * Refresh token bị server từ chối (401) thì xóa phiên; lỗi khác (mất mạng) giữ nguyên token và ném lỗi lên.
 */
export function createAuthTransport({ storage, refresh }: Deps) {
  let cache: Tokens | null | undefined;
  let onSignedOut: () => void = () => {};
  let onLocked: (ma: string) => void = () => {};

  const load = async () => {
    if (cache === undefined) cache = await storage.read();
    return cache;
  };
  const save = async (tokens: Tokens) => {
    await storage.write(tokens);
    cache = tokens;
  };
  const clear = async () => {
    cache = null;
    await storage.clear();
  };

  // Ném lỗi chứ không trả `null`: `null` làm client gọi `onUnauthorized` và đăng xuất oan người vừa đăng nhập.
  const loiDoiPhien = () =>
    new ApiError('Phiên đăng nhập đã thay đổi.', undefined, 'SESSION_CHANGED');

  const doRefresh = async () => {
    const current = await load();
    if (!current) return null;
    try {
      const result = await refresh(current.refreshToken);
      // Đã đăng xuất hoặc người khác đăng nhập trong lúc chờ: token này là của phiên cũ.
      if (cache !== current) throw loiDoiPhien();
      const moi = { accessToken: result.access_token, refreshToken: result.refresh_token };
      cache = moi;
      await storage.write(moi);
      if (cache !== moi) {
        // Phiên đổi đúng lúc đang ghi: trả kho về đúng phiên hiện tại.
        await (cache ? storage.write(cache) : storage.clear());
        throw loiDoiPhien();
      }
      return result.access_token;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        if (cache !== current) throw loiDoiPhien();
        await clear();
        const ma = maKhangCaoCua(error);
        if (ma) onLocked(ma);
        return null;
      }
      throw error;
    }
  };
  // Mọi client dùng chung transport này, nên dedupe ở đây: refresh token bị xoay một lần dù nhiều request cùng 401.
  let refreshTask: Promise<string | null> | undefined;

  const transport: AuthTransport = {
    async getAccessToken() {
      return (await load())?.accessToken ?? null;
    },
    refresh() {
      refreshTask ??= doRefresh().finally(() => {
        refreshTask = undefined;
      });
      return refreshTask;
    },
    async onUnauthorized() {
      await clear();
      onSignedOut();
    },
  };

  return {
    transport,
    save,
    clear,
    /** Quên token trong bộ nhớ và đọc lại từ storage (khi khởi động app). */
    reload() {
      cache = undefined;
      return load();
    },
    /** Phiên gọi khi token bị xóa ngoài ý muốn, để chuyển về trạng thái khách. */
    setOnSignedOut(callback: () => void) {
      onSignedOut = callback;
    },
    /** Refresh bị từ chối vì tài khoản bị khóa: kèm mã để gửi kháng cáo. */
    setOnLocked(callback: (ma: string) => void) {
      onLocked = callback;
    },
  };
}
