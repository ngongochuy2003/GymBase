import {
  create,
  isAxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios';
import { toApiError } from './api-error';

/** Cầu nối giữa client HTTP và nơi giữ token; client không biết token lưu ở đâu. */
export interface AuthTransport {
  getAccessToken(): Promise<string | null>;
  /** Đổi lấy access token mới; trả null khi phiên không còn. */
  refresh(): Promise<string | null>;
  onUnauthorized(): Promise<void>;
}

export type ApiClient = AxiosInstance;

type RetryConfig = InternalAxiosRequestConfig & { _retried?: boolean };

/**
 * Client HTTP của một kênh API. Có `auth` thì tự gắn Bearer token, gặp 401 thì refresh một lần rồi gửi lại.
 * Mọi lỗi ném ra đều là `ApiError`.
 */
export function createApiClient(
  baseURL: string,
  auth?: AuthTransport,
  options?: AxiosRequestConfig,
): ApiClient {
  const client = create({ ...options, baseURL, timeout: 15_000 });

  client.interceptors.request.use(async (config) => {
    const token = await auth?.getAccessToken();
    if (token) config.headers.set('Authorization', `Bearer ${token}`);
    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    async (error: unknown) => {
      if (isAxiosError(error) && error.response?.status === 401 && auth) {
        const config = error.config as RetryConfig | undefined;
        if (config && !config._retried) {
          config._retried = true;
          let token: string | null;
          try {
            token = await auth.refresh();
          } catch (refreshError) {
            // Refresh lỗi vì mất mạng hay server (không phải bị từ chối): giữ phiên, báo lỗi đó lên.
            return Promise.reject(toApiError(refreshError));
          }
          if (token) {
            config.headers.set('Authorization', `Bearer ${token}`);
            return client.request(config);
          }
        }
        await auth.onUnauthorized();
      }
      return Promise.reject(toApiError(error));
    },
  );
  return client;
}
