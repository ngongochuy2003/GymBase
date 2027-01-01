import { ApiError } from '@/core/api/api-error';
import { createAuthTransport } from '@/core/auth/auth-transport';
import type { AuthResult, AuthUser } from '@/core/auth/types';
import type { Tokens } from '@/core/storage/token-storage';

const user = { id: '1', email: 'a@gymbase.local', ho_ten: 'A', vai_tro: 'User' } as AuthUser;
const refreshed: AuthResult = {
  access_token: 'access-2',
  expires_in: 900,
  refresh_token: 'refresh-2',
  user,
};

function setup(initial: Tokens | null, refresh = jest.fn(async () => refreshed)) {
  const storage = {
    read: jest.fn(async () => initial),
    write: jest.fn(async () => undefined),
    clear: jest.fn(async () => undefined),
  };
  const onSignedOut = jest.fn();
  const auth = createAuthTransport({ storage, refresh });
  auth.setOnSignedOut(onSignedOut);
  return { auth, storage, refresh, onSignedOut };
}

const tokens: Tokens = { accessToken: 'access-1', refreshToken: 'refresh-1' };

test('reads the access token from storage once and then from memory', async () => {
  const { auth, storage } = setup(tokens);

  expect(await auth.transport.getAccessToken()).toBe('access-1');
  expect(await auth.transport.getAccessToken()).toBe('access-1');

  expect(storage.read).toHaveBeenCalledTimes(1);
});

test('has no access token when nothing is stored', async () => {
  const { auth } = setup(null);

  expect(await auth.transport.getAccessToken()).toBeNull();
  expect(await auth.transport.refresh()).toBeNull();
});

test('refresh rotates the stored tokens and returns the new access token', async () => {
  const { auth, storage, refresh } = setup(tokens);

  expect(await auth.transport.refresh()).toBe('access-2');

  expect(refresh).toHaveBeenCalledWith('refresh-1');
  expect(storage.write).toHaveBeenCalledWith({
    accessToken: 'access-2',
    refreshToken: 'refresh-2',
  });
  expect(await auth.transport.getAccessToken()).toBe('access-2');
});

test('a rejected refresh token clears the session and reports no token', async () => {
  const refresh = jest.fn(async () => {
    throw new ApiError('Hết phiên.', 401, 'UNAUTHORIZED');
  });
  const { auth, storage } = setup(tokens, refresh);

  expect(await auth.transport.refresh()).toBeNull();

  expect(storage.clear).toHaveBeenCalled();
  expect(await auth.transport.getAccessToken()).toBeNull();
});

test('a refresh that fails for another reason keeps the tokens and surfaces the error', async () => {
  const refresh = jest.fn(async () => {
    throw new ApiError('Không thể kết nối.', undefined, 'NETWORK');
  });
  const { auth, storage } = setup(tokens, refresh);

  await expect(auth.transport.refresh()).rejects.toMatchObject({ code: 'NETWORK' });

  expect(storage.clear).not.toHaveBeenCalled();
  expect(await auth.transport.getAccessToken()).toBe('access-1');
});

test('onUnauthorized clears the tokens and tells the session it is signed out', async () => {
  const { auth, storage, onSignedOut } = setup(tokens);

  await auth.transport.onUnauthorized();

  expect(storage.clear).toHaveBeenCalled();
  expect(onSignedOut).toHaveBeenCalledTimes(1);
  expect(await auth.transport.getAccessToken()).toBeNull();
});

test('reload forgets the in-memory tokens and reads storage again', async () => {
  const { auth, storage } = setup(tokens);
  await auth.transport.getAccessToken();

  await auth.reload();

  expect(storage.read).toHaveBeenCalledTimes(2);
});

test('concurrent refreshes share one call so the refresh token rotates once', async () => {
  const { auth, refresh } = setup(tokens);

  const results = await Promise.all([auth.transport.refresh(), auth.transport.refresh()]);

  expect(results).toEqual(['access-2', 'access-2']);
  expect(refresh).toHaveBeenCalledTimes(1);
});

describe('phiên đổi trong lúc đang đổi token', () => {
  const phienMoi: Tokens = { accessToken: 'access-b', refreshToken: 'refresh-b' };

  /** Yêu cầu refresh treo tới khi test cho kết quả. */
  function dangRefresh() {
    let xong!: (ketQua: AuthResult) => void;
    let hong!: (loi: unknown) => void;
    const refresh = jest.fn(
      () =>
        new Promise<AuthResult>((resolve, reject) => {
          xong = resolve;
          hong = reject;
        }),
    );
    const thu = setup(tokens, refresh);
    const ketQua = thu.auth.transport.refresh().then(
      (token) => ({ token }),
      (loi: unknown) => ({ loi }),
    );
    return { ...thu, ketQua, xong: () => xong(refreshed), hong: (loi: unknown) => hong(loi) };
  }
  const doi = { loi: expect.objectContaining({ code: 'SESSION_CHANGED' }) };
  const nhuongLuot = () => new Promise<void>((resolve) => setImmediate(() => resolve()));

  test('đã đăng xuất thì token mới không được lưu lại', async () => {
    const { auth, storage, ketQua, xong } = dangRefresh();
    await nhuongLuot();
    await auth.clear();

    xong();

    expect(await ketQua).toEqual(doi);
    expect(storage.write).not.toHaveBeenCalled();
    expect(await auth.transport.getAccessToken()).toBeNull();
  });

  test('người khác đã đăng nhập thì giữ nguyên token của họ', async () => {
    const { auth, storage, ketQua, xong } = dangRefresh();
    await nhuongLuot();
    await auth.save(phienMoi);

    xong();

    expect(await ketQua).toEqual(doi);
    expect(storage.write).toHaveBeenCalledTimes(1);
    expect(await auth.transport.getAccessToken()).toBe('access-b');
  });

  test('phiên cũ bị từ chối thì không xóa phiên của người vừa đăng nhập', async () => {
    const { auth, storage, ketQua, hong } = dangRefresh();
    await nhuongLuot();
    await auth.save(phienMoi);

    hong(new ApiError('Hết phiên.', 401, 'UNAUTHORIZED'));

    expect(await ketQua).toEqual(doi);
    expect(storage.clear).not.toHaveBeenCalled();
    expect(await auth.transport.getAccessToken()).toBe('access-b');
  });

  test('đăng xuất đúng lúc đang ghi token mới thì kho vẫn trống', async () => {
    const { auth, storage, ketQua, xong } = dangRefresh();
    let ghiXong!: () => void;
    storage.write.mockImplementationOnce(
      () => new Promise((resolve) => (ghiXong = () => resolve(undefined))),
    );
    await nhuongLuot();
    xong();
    await nhuongLuot();
    await auth.clear();

    ghiXong();

    expect(await ketQua).toEqual(doi);
    expect(storage.clear).toHaveBeenCalledTimes(2);
    expect(await auth.transport.getAccessToken()).toBeNull();
  });
});
