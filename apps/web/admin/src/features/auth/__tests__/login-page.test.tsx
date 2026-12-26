import { ApiError } from '@gymbase/web-shared/api';
import { SessionProvider, type AuthRuntime, type AuthUser } from '@gymbase/web-shared/auth';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { LoginPage } from '../pages/login-page';

const user = (vaiTro: string) => ({ id: '1', ho_ten: 'An', vai_tro: vaiTro }) as AuthUser;

function setup(login: AuthRuntime['authApi']['login']) {
  const runtime = {
    authApi: { login, logout: vi.fn().mockResolvedValue(undefined), me: vi.fn() },
    tokens: {
      save: vi.fn(),
      clear: vi.fn(),
      hasSession: () => false,
      onSignedOut: () => () => {},
    },
  } as unknown as AuthRuntime;
  render(
    <SessionProvider
      runtime={runtime}
      canAccess={(current) => current.vai_tro === 'Admin'}
      accessDeniedMessage="Tài khoản này không có quyền quản trị."
    >
      <LoginPage />
    </SessionProvider>,
  );
  return runtime;
}

const fillAndSubmit = async (email: string, password: string) => {
  await userEvent.type(screen.getByLabelText('Email'), email);
  await userEvent.type(screen.getByLabelText('Mật khẩu'), password);
  await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
};

describe('LoginPage', () => {
  it('kiểm tra dữ liệu trước khi gọi API', async () => {
    const login = vi.fn();
    setup(login);

    await userEvent.click(await screen.findByRole('button', { name: 'Đăng nhập' }));

    expect(await screen.findByText('Email không đúng định dạng.')).toBeInTheDocument();
    expect(screen.getByText('Nhập mật khẩu.')).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
  });

  it('hiện câu lỗi của API khi sai thông tin', async () => {
    setup(vi.fn().mockRejectedValue(new ApiError('Email hoặc mật khẩu không đúng.', 401)));

    await fillAndSubmit('An@GymBase.local ', 'sai-mat-khau');

    expect(await screen.findByRole('alert')).toHaveTextContent('Email hoặc mật khẩu không đúng.');
  });

  it('tài khoản không phải Admin: thu hồi phiên vừa tạo và báo không có quyền', async () => {
    const login = vi.fn().mockResolvedValue({
      access_token: 'a',
      expires_in: 900,
      user: user('User'),
    });
    const runtime = setup(login);

    await fillAndSubmit('An@GymBase.local', 'mat-khau-dung');

    expect(await screen.findByRole('alert')).toHaveTextContent('không có quyền quản trị');
    expect(login).toHaveBeenCalledWith({ email: 'an@gymbase.local', mat_khau: 'mat-khau-dung' });
    expect(runtime.authApi.logout).toHaveBeenCalledOnce();
    expect(runtime.tokens.clear).toHaveBeenCalled();
  });
});
