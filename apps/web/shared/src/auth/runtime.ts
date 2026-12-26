import { createApiClient, type ApiClient } from '../api/client';
import { createAuthApi, type AuthApi } from './auth-api';
import { createAuthTransport, type AuthTokens } from './auth-transport';
import { createSessionMarker } from './session-marker';

export type AuthRuntime = {
  /** Client có xác thực của kênh API; mọi feature gọi API qua đây. */
  client: ApiClient;
  authApi: AuthApi;
  tokens: AuthTokens;
};

type Options = {
  /** Gốc của kênh API, ví dụ `http://localhost:5020/api/v1/web`. */
  apiBaseUrl: string;
  /** Định danh của app (`admin`, `user`): tách dấu phiên và khóa refresh giữa các app. */
  appId: string;
};

/** Dựng một lần cho mỗi app: client HTTP, API xác thực và nơi giữ token, đã nối với nhau. */
export function createAuthRuntime({ apiBaseUrl, appId }: Options): AuthRuntime {
  const sessionKey = `gymbase.${appId}.session`;
  const anonymousClient = createApiClient(apiBaseUrl);
  const { transport, ...tokens } = createAuthTransport({
    marker: createSessionMarker(sessionKey),
    refresh: () => authApi.refresh(),
    lockName: sessionKey,
  });
  const client = createApiClient(apiBaseUrl, transport);
  const authApi = createAuthApi({ anonymousClient, client, deviceName: `web-${appId}` });
  return { client, authApi, tokens };
}
