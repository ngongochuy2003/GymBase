import { act, renderHook, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { ApiError } from '@/core/api/api-error';
import { authApi, authRuntime } from '@/core/api/auth-api';
import { SessionProvider, useSession } from '@/core/auth/session';
import type { AuthResult, AuthUser } from '@/core/auth/types';
import { userStorage } from '@/core/storage/user-storage';
import {
  datNotificationAdapterChoTest,
  type NotificationAdapter,
} from '@/shared/notifications/notification-adapter';
import * as thietBi from '@/shared/notifications/thiet-bi';

const nguoi = (id: string) =>
  ({
    id,
    ho_ten: `Người ${id}`,
    email: `${id}@gymbase.test`,
    vai_tro: 'User',
    is_dang_nhap_lan_dau: false,
  }) as AuthUser;
const phien = (id: string): AuthResult => ({
  access_token: `access-${id}`,
  expires_in: 900,
  refresh_token: `refresh-${id}`,
  user: nguoi(id),
});

/** Promise điều khiển được từ ngoài, thay cho một yêu cầu mạng chậm. */
function hen<T>() {
  let xong!: (giaTri: T) => void;
  let hong!: (loi: unknown) => void;
  const promise = new Promise<T>((resolve, reject) => {
    xong = resolve;
    hong = reject;
  });
  return { promise, xong, hong };
}

const moPhien = () => renderHook(() => useSession(), { wrapper: SessionProvider });

/** Máy đang giữ phiên và hồ sơ của `id` từ lần mở trước. */
function coPhienCu(id: string) {
  jest
    .mocked(SecureStore.getItemAsync)
    .mockImplementation(async (khoa) =>
      khoa === 'gymbase.session.tokens'
        ? JSON.stringify({ accessToken: `access-${id}`, refreshToken: `refresh-${id}` })
        : null,
    );
  jest.spyOn(userStorage, 'read').mockResolvedValue(nguoi(id));
}

beforeEach(() => {
  jest.mocked(SecureStore.getItemAsync).mockImplementation(async () => null);
  jest.spyOn(userStorage, 'write').mockResolvedValue();
  jest.spyOn(userStorage, 'clear').mockResolvedValue();
  jest.spyOn(thietBi, 'goThietBiAsync').mockResolvedValue();
  jest.spyOn(authApi, 'logout').mockResolvedValue(undefined);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('mở app khi máy còn phiên', () => {
  test('mạng chậm thì vào app ngay bằng hồ sơ đã lưu, có hồ sơ mới thì cập nhật', async () => {
    coPhienCu('a');
    const me = hen<AuthUser>();
    jest.spyOn(authApi, 'me').mockReturnValue(me.promise);

    const { result } = await moPhien();

    await waitFor(() => expect(result.current.status).toBe('authenticated'));
    expect(result.current.user?.id).toBe('a');

    await act(async () => me.xong({ ...nguoi('a'), ho_ten: 'Tên mới' }));
    expect(result.current.user?.ho_ten).toBe('Tên mới');
  });

  test('server báo phiên đã bị thu hồi thì về trạng thái khách', async () => {
    coPhienCu('a');
    const me = hen<AuthUser>();
    jest.spyOn(authApi, 'me').mockReturnValue(me.promise);
    const { result } = await moPhien();
    await waitFor(() => expect(result.current.status).toBe('authenticated'));

    await act(async () => me.hong(new ApiError('Hết phiên.', 401, 'UNAUTHORIZED')));

    await waitFor(() => expect(result.current.status).toBe('guest'));
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('gymbase.session.tokens');
  });

  test('đăng xuất trước khi hồ sơ về thì không bị đưa ngược vào app', async () => {
    coPhienCu('a');
    const me = hen<AuthUser>();
    jest.spyOn(authApi, 'me').mockReturnValue(me.promise);
    const { result } = await moPhien();
    await waitFor(() => expect(result.current.status).toBe('authenticated'));

    await act(async () => result.current.signOut());
    await act(async () => me.xong(nguoi('a')));

    expect(result.current.status).toBe('guest');
  });

  test('phiên cũ báo 401 muộn không làm mất phiên vừa đăng nhập', async () => {
    coPhienCu('a');
    const me = hen<AuthUser>();
    jest.spyOn(authApi, 'me').mockReturnValue(me.promise);
    jest.spyOn(authApi, 'login').mockResolvedValue(phien('b'));
    const { result } = await moPhien();
    await waitFor(() => expect(result.current.status).toBe('authenticated'));
    await act(async () => result.current.signOut());
    await act(async () => void (await result.current.signIn('b@gymbase.test', 'mk')));
    jest.mocked(SecureStore.deleteItemAsync).mockClear();

    await act(async () => me.hong(new ApiError('Hết phiên.', 401, 'UNAUTHORIZED')));

    expect(result.current.user?.id).toBe('b');
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  });
});

test('đăng nhập được tài khoản khác thì quên mã kháng cáo của tài khoản bị khóa', async () => {
  jest
    .spyOn(authApi, 'login')
    .mockRejectedValueOnce(
      new ApiError('Tài khoản bị khóa.', 401, 'AUTH_ACCOUNT_LOCKED', { ma_khang_cao: ['ma-a'] }),
    )
    .mockResolvedValueOnce(phien('b'));
  const { result } = await moPhien();
  await waitFor(() => expect(result.current.status).toBe('guest'));
  await act(async () => void (await result.current.signIn('a@gymbase.test', 'mk').catch(() => {})));
  expect(result.current.maKhangCao).toBe('ma-a');

  await act(async () => void (await result.current.signIn('b@gymbase.test', 'mk')));
  await act(async () => result.current.signOut());

  expect(result.current.maKhangCao).toBeNull();
});

describe('đăng xuất khi mạng treo', () => {
  async function vaoApp() {
    coPhienCu('a');
    jest.spyOn(authApi, 'me').mockResolvedValue(nguoi('a'));
    const man = await moPhien();
    await waitFor(() => expect(man.result.current.status).toBe('authenticated'));
    return man;
  }

  test('không chờ server quá vài giây', async () => {
    jest.mocked(thietBi.goThietBiAsync).mockReturnValue(new Promise(() => {}));
    jest.mocked(authApi.logout).mockReturnValue(new Promise(() => {}));
    const { result } = await vaoApp();
    jest.useFakeTimers();

    await act(async () => {
      const xong = result.current.signOut();
      await jest.advanceTimersByTimeAsync(7_000);
      await xong;
    });

    expect(result.current.status).toBe('guest');
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('gymbase.session.tokens');
  });

  test('gỡ thiết bị xong mới thu hồi phiên, vì phiên đã thu hồi thì không gỡ được nữa', async () => {
    const go = hen<void>();
    jest.mocked(thietBi.goThietBiAsync).mockReturnValue(go.promise);
    const { result } = await vaoApp();

    let xong!: Promise<void>;
    await act(async () => {
      xong = result.current.signOut();
    });
    expect(authApi.logout).not.toHaveBeenCalled();

    await act(async () => {
      go.xong();
      await xong;
    });
    expect(authApi.logout).toHaveBeenCalledTimes(1);
  });

  test('người kế tiếp chỉ vào sau khi yêu cầu còn treo của phiên cũ kết thúc', async () => {
    const thuHoi = hen<undefined>();
    jest.mocked(authApi.logout).mockReturnValue(thuHoi.promise);
    jest.spyOn(authApi, 'login').mockResolvedValue(phien('b'));
    const { result } = await vaoApp();
    jest.useFakeTimers();
    await act(async () => {
      const xong = result.current.signOut();
      await jest.advanceTimersByTimeAsync(7_000);
      await xong;
    });

    let vao!: Promise<AuthResult>;
    await act(async () => {
      vao = result.current.signIn('b@gymbase.test', 'mk');
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(result.current.status).toBe('guest');

    await act(async () => {
      thuHoi.hong(new ApiError('Hết phiên.', 401, 'UNAUTHORIZED'));
      await vao;
    });
    expect(result.current.user?.id).toBe('b');
  });
});

describe('đăng xuất khi không báo được server gỡ thiết bị', () => {
  const KHOA = 'gymbase.push.cho-huy';
  /** Máy có bộ nhớ thật và một adapter thông báo; `huy` là việc hủy push token với Google. */
  async function vaoAppCoPush(huy: jest.Mock) {
    const kho = new Map<string, string>([
      [
        'gymbase.session.tokens',
        JSON.stringify({ accessToken: 'access-a', refreshToken: 'refresh-a' }),
      ],
    ]);
    jest.mocked(SecureStore.getItemAsync).mockImplementation(async (k) => kho.get(k) ?? null);
    jest.mocked(SecureStore.setItemAsync).mockImplementation(async (k, v) => void kho.set(k, v));
    jest.mocked(SecureStore.deleteItemAsync).mockImplementation(async (k) => void kho.delete(k));
    jest.spyOn(userStorage, 'read').mockResolvedValue(nguoi('a'));
    jest.spyOn(authApi, 'me').mockResolvedValue(nguoi('a'));
    const donKhay = jest.fn().mockResolvedValue(undefined);
    datNotificationAdapterChoTest({
      unregisterForNotificationsAsync: huy,
      dismissAllNotificationsAsync: donKhay,
      getAllScheduledNotificationsAsync: async () => [],
    } as unknown as NotificationAdapter);
    const man = await moPhien();
    await waitFor(() => expect(man.result.current.status).toBe('authenticated'));
    return { ...man, kho, donKhay };
  }
  afterEach(() => datNotificationAdapterChoTest(undefined));

  test('gỡ được thì không đụng push token, vẫn dọn khay', async () => {
    const huy = jest.fn().mockResolvedValue(undefined);
    const { result, donKhay } = await vaoAppCoPush(huy);
    await act(async () => result.current.signOut());
    expect(huy).not.toHaveBeenCalled();
    expect(donKhay).toHaveBeenCalled();
  });

  test('mất mạng: thử hủy push token, chưa được thì thử lại tới khi xong', async () => {
    jest.mocked(thietBi.goThietBiAsync).mockRejectedValue(new Error('mạng'));
    const huy = jest.fn().mockRejectedValue(new Error('SERVICE_NOT_AVAILABLE'));
    const { result, kho } = await vaoAppCoPush(huy);
    jest.useFakeTimers();
    await act(async () => result.current.signOut());
    expect(result.current.status).toBe('guest');
    expect(kho.has(KHOA)).toBe(true);

    huy.mockResolvedValue(undefined);
    await act(async () => jest.advanceTimersByTimeAsync(31_000));
    expect(kho.has(KHOA)).toBe(false);
    const soLan = huy.mock.calls.length;
    await act(async () => jest.advanceTimersByTimeAsync(120_000));
    expect(huy).toHaveBeenCalledTimes(soLan);
  });

  test('người khác đăng nhập trước khi hủy được thì thôi, vì token đã chuyển sang họ', async () => {
    jest.mocked(thietBi.goThietBiAsync).mockRejectedValue(new Error('mạng'));
    jest.spyOn(authApi, 'login').mockResolvedValue(phien('b'));
    const huy = jest.fn().mockRejectedValue(new Error('SERVICE_NOT_AVAILABLE'));
    const { result, kho } = await vaoAppCoPush(huy);
    await act(async () => result.current.signOut());
    await act(async () => void (await result.current.signIn('b@gymbase.test', 'mk')));
    expect(result.current.user?.id).toBe('b');
    expect(kho.has(KHOA)).toBe(false);
  });
});

describe('phiên bị thu hồi khi đang dùng app', () => {
  async function dangDung() {
    coPhienCu('a');
    jest.spyOn(authApi, 'me').mockResolvedValue(nguoi('a'));
    const bao = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const { result } = await moPhien();
    await waitFor(() => expect(result.current.status).toBe('authenticated'));
    return { result, bao };
  }

  test('nói rõ là hết phiên, nhiều yêu cầu cùng bị từ chối cũng chỉ báo một lần', async () => {
    const { result, bao } = await dangDung();
    await act(async () => {
      await authRuntime.transport.onUnauthorized();
      await authRuntime.transport.onUnauthorized();
    });
    await waitFor(() => expect(result.current.status).toBe('guest'));
    expect(bao).toHaveBeenCalledTimes(1);
    expect(bao).toHaveBeenCalledWith('Phiên đăng nhập đã hết', expect.any(String));
  });

  test('tự bấm đăng xuất thì không báo hết phiên', async () => {
    const { result, bao } = await dangDung();
    await act(async () => result.current.signOut());
    await waitFor(() => expect(result.current.status).toBe('guest'));
    expect(bao).not.toHaveBeenCalled();
  });
  test('đang chờ server đăng xuất mà yêu cầu khác bị từ chối thì cũng không báo hết phiên', async () => {
    const { result, bao } = await dangDung();
    let xong: () => void = () => undefined;
    jest.spyOn(authApi, 'logout').mockReturnValue(new Promise<void>((r) => (xong = r)) as never);
    let viec: Promise<void> = Promise.resolve();
    await act(async () => {
      viec = result.current.signOut();
      await authRuntime.transport.onUnauthorized();
    });
    await act(async () => {
      xong();
      await viec;
    });
    expect(result.current.status).toBe('guest');
    expect(bao).not.toHaveBeenCalled();
  });
});
