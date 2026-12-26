import type { ApiClient } from '../api/client';
import type { AuthResult, AuthUser, LoginInput } from './types';

type Deps = {
  /** Client không gắn token: ở login và refresh, 401 nghĩa là sai thông tin chứ không phải hết phiên. */
  anonymousClient: ApiClient;
  client: ApiClient;
  /** Tên hiện trong danh sách phiên của người dùng (`phien_dang_nhap.ten_thiet_bi`). */
  deviceName: string;
};

/** API khác origin với trang: phải bật thì trình duyệt mới gửi và nhận cookie refresh token. Chỉ các endpoint này cần. */
const WITH_COOKIE = { withCredentials: true } as const;

/** Các endpoint xác thực của kênh `/api/v1/web/auth` (docs/api/xac-thuc.md, mục 4.1). */
export function createAuthApi({ anonymousClient, client, deviceName }: Deps) {
  return {
    async login(input: LoginInput): Promise<AuthResult> {
      const body = { ...input, ten_thiet_bi: deviceName };
      const { data } = await anonymousClient.post<AuthResult>('/auth/login', body, WITH_COOKIE);
      return data;
    },
    /** Refresh token đi trong cookie nên không có tham số. */
    async refresh(): Promise<AuthResult> {
      const { data } = await anonymousClient.post<AuthResult>('/auth/refresh', null, WITH_COOKIE);
      return data;
    },
    async logout(): Promise<void> {
      await client.post('/auth/logout', null, WITH_COOKIE);
    },
    async me(): Promise<AuthUser> {
      const { data } = await client.get<AuthUser>('/auth/me');
      return data;
    },
  };
}

export type AuthApi = ReturnType<typeof createAuthApi>;
