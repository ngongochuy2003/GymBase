import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/api-error';
import { createAuthTransport } from './auth-transport';
import { createSessionMarker } from './session-marker';
import type { AuthResult } from './types';

const KEY = 'test.session';
const result = (n: number) => ({ access_token: `access-${n}` }) as AuthResult;

const setup = (refresh: () => Promise<AuthResult>) =>
  createAuthTransport({ marker: createSessionMarker(KEY), refresh, lockName: KEY });

describe('createAuthTransport', () => {
  beforeEach(() => localStorage.clear());

  it('không ghi token nào ra storage, chỉ ghi dấu có phiên', () => {
    setup(vi.fn()).save(result(1));
    expect({ ...localStorage }).toEqual({ [KEY]: '1' });
  });

  it('tải lại trang: đổi cookie lấy access token, nhiều request chỉ đổi một lần', async () => {
    localStorage.setItem(KEY, '1');
    const refresh = vi.fn().mockResolvedValue(result(2));
    const { transport } = setup(refresh);

    const tokens = await Promise.all([transport.getAccessToken(), transport.getAccessToken()]);

    expect(tokens).toEqual(['access-2', 'access-2']);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it('server từ chối cookie thì xóa phiên', async () => {
    localStorage.setItem(KEY, '1');
    const { transport } = setup(vi.fn().mockRejectedValue(new ApiError('hết phiên', 401)));

    expect(await transport.refresh()).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('mất mạng khi refresh thì giữ phiên và ném lỗi lên', async () => {
    localStorage.setItem(KEY, '1');
    const { transport } = setup(vi.fn().mockRejectedValue(new ApiError('mất mạng')));

    await expect(transport.refresh()).rejects.toThrow('mất mạng');
    expect(localStorage.getItem(KEY)).toBe('1');
  });

  it('không có phiên thì không gọi refresh', async () => {
    const refresh = vi.fn();
    expect(await setup(refresh).transport.getAccessToken()).toBeNull();
    expect(refresh).not.toHaveBeenCalled();
  });

  it.each([KEY, null])('tab khác đăng xuất thì tab này cũng mất phiên (key %s)', (key) => {
    const auth = setup(vi.fn());
    auth.save(result(1));
    const onSignedOut = vi.fn();
    const unsubscribe = auth.onSignedOut(onSignedOut);

    localStorage.removeItem(KEY);
    window.dispatchEvent(new StorageEvent('storage', { key, newValue: null }));

    expect(onSignedOut).toHaveBeenCalledOnce();
    unsubscribe();
  });
});
