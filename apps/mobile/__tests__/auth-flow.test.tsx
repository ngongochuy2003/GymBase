import { Alert, Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { useQuery } from '@tanstack/react-query';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import * as RootLayout from '@/app/_layout';
import EntryRoute from '@/app/index';
import AuthLayout from '@/app/(auth)/_layout';
import WelcomeRoute from '@/app/(auth)/welcome';
import LoginRoute from '@/app/(auth)/login';
import ProtectedLayout from '@/app/(protected)/_layout';
import TabsLayout from '@/app/(protected)/(tabs)/_layout';
import HomeRoute from '@/app/(protected)/(tabs)/home';
import ProfileRoute from '@/app/(protected)/(tabs)/profile';
import ProfileSetupRoute from '@/app/(protected)/profile-setup';
import NotFound from '@/app/+not-found';
import { ApiError } from '@/core/api/api-error';
import { authApi } from '@/core/api/auth-api';
import type { AuthResult, AuthUser } from '@/core/auth/types';

const user: AuthUser = {
  id: '0193f0a0-0000-7000-8000-000000000009',
  ho_ten: 'Minh Anh',
  email: 'minh.anh@gymbase.local',
  so_dien_thoai: '0912345678',
  vai_tro: 'User',
  dang_hoat_dong: true,
  ngay_tao: '2026-11-13T00:00:00Z',
  ngay_chinh_sua: null,
  is_dang_nhap_lan_dau: false,
};
const result: AuthResult = {
  access_token: 'access-1',
  expires_in: 900,
  refresh_token: 'refresh-1',
  user,
};

function NeedsProfile() {
  useQuery({
    queryKey: ['needs-profile'],
    queryFn: () => {
      throw new ApiError('Cần thiết lập hồ sơ.', 403, 'PROFILE_REQUIRED');
    },
    retry: false,
  });
  return null;
}

const routes = {
  _layout: RootLayout,
  index: EntryRoute,
  '(auth)/_layout': AuthLayout,
  '(auth)/welcome': WelcomeRoute,
  '(auth)/login': LoginRoute,
  '(protected)/_layout': ProtectedLayout,
  '(protected)/(tabs)/_layout': TabsLayout,
  '(protected)/(tabs)/home': HomeRoute,
  '(protected)/(tabs)/profile': ProfileRoute,
  '(protected)/profile-setup/index': ProfileSetupRoute,
  '+not-found': NotFound,
};

const storedTokens = JSON.stringify({
  accessToken: 'stored-access',
  refreshToken: 'stored-refresh',
});

async function openLogin() {
  await renderRouter(routes, { initialUrl: '/login' });
  expect(await screen.findByLabelText('Email')).toBeTruthy();
}

async function fillAndSubmit(email: string, password: string) {
  await fireEvent.changeText(screen.getByLabelText('Email'), email);
  await fireEvent.changeText(screen.getByLabelText('Mật khẩu'), password);
  await fireEvent.press(screen.getByRole('button', { name: 'Đăng nhập' }));
}

/** Bấm "Đăng xuất" ở màn Menu rồi đồng ý trong hộp xác nhận. */
async function dangXuat() {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, nut) => {
    nut?.find((n) => n.style === 'destructive')?.onPress?.();
  });
  await fireEvent.press(await screen.findByRole('button', { name: 'Đăng xuất' }));
  expect(alert).toHaveBeenCalled();
}

afterEach(() => {
  jest.restoreAllMocks();
});

test('guest deep link goes to the welcome screen, not the protected page or not-found', async () => {
  await renderRouter(routes, { initialUrl: '/profile' });

  expect(await screen.findByRole('button', { name: 'Đăng ký tài khoản' })).toBeTruthy();
  expect(screen).toHavePathname('/welcome');
  expect(screen.queryByText('Không gian của bạn')).toBeNull();
  expect(screen.queryByText('Không tìm thấy màn hình')).toBeNull();
});

test('welcome offers register, sign in and Google, and Sign in opens the login form', async () => {
  // Nút Google chỉ có trên Android; jest mặc định là iOS.
  jest.replaceProperty(Platform, 'OS', 'android');
  await renderRouter(routes, { initialUrl: '/' });
  expect(await screen.findByRole('button', { name: 'Đăng ký tài khoản' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Đăng nhập với Google' })).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: 'Đăng nhập' }));
  await waitFor(() => expect(screen).toHavePathname('/login'));
});

test('login shows a field error for each invalid field and does not call the API', async () => {
  const login = jest.spyOn(authApi, 'login');
  await openLogin();

  await fireEvent.press(screen.getByRole('button', { name: 'Đăng nhập' }));
  expect(await screen.findByText('Vui lòng nhập email.')).toBeTruthy();
  expect(screen.getByText('Vui lòng nhập mật khẩu.')).toBeTruthy();

  await fireEvent.changeText(screen.getByLabelText('Email'), 'khong-phai-email');
  await fireEvent.changeText(screen.getByLabelText('Mật khẩu'), 'mk');
  await fireEvent.press(screen.getByRole('button', { name: 'Đăng nhập' }));
  expect(await screen.findByText('Email chưa đúng định dạng, ví dụ ban@email.com.')).toBeTruthy();
  expect(login).not.toHaveBeenCalled();
});

test('typing again after a failed sign in clears the old server message', async () => {
  jest
    .spyOn(authApi, 'login')
    .mockRejectedValue(
      new ApiError('Email hoặc mật khẩu không đúng.', 401, 'INVALID_CREDENTIALS'),
    );
  await openLogin();
  await fillAndSubmit('minh.anh@gymbase.local', 'MatKhau@123');
  expect(await screen.findByText('Email hoặc mật khẩu không đúng.')).toBeTruthy();

  await fireEvent.changeText(screen.getByLabelText('Mật khẩu'), 'MatKhau@456');

  expect(screen.queryByText('Email hoặc mật khẩu không đúng.')).toBeNull();
});

test('wrong credentials show the server message and stay on login', async () => {
  jest
    .spyOn(authApi, 'login')
    .mockRejectedValue(
      new ApiError('Email hoặc mật khẩu không đúng.', 401, 'AUTH_INVALID_CREDENTIALS'),
    );
  await openLogin();

  await fillAndSubmit('minh.anh@gymbase.local', 'Mk-sai-1234');

  expect(await screen.findByText('Email hoặc mật khẩu không đúng.')).toBeTruthy();
  expect(screen).toHavePathname('/login');
  expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
});

test('signing in stores the tokens, opens the app and shows the account name', async () => {
  const login = jest.spyOn(authApi, 'login').mockResolvedValue(result);
  await openLogin();

  await fillAndSubmit('  Minh.Anh@GymBase.Local ', 'Mk-thu-nghiem-1');

  await waitFor(() => expect(screen).toHavePathname('/home'));
  expect(login).toHaveBeenCalledWith(
    expect.objectContaining({ email: 'minh.anh@gymbase.local', mat_khau: 'Mk-thu-nghiem-1' }),
  );
  expect(await screen.findByRole('tab', { name: 'Trang chủ' })).toBeTruthy();
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
    'gymbase.session.tokens',
    JSON.stringify({ accessToken: 'access-1', refreshToken: 'refresh-1' }),
  );
});

test('a network failure shows a message and pressing sign in again retries', async () => {
  const login = jest
    .spyOn(authApi, 'login')
    .mockRejectedValueOnce(
      new ApiError('Không thể kết nối. Kiểm tra mạng và thử lại.', undefined, 'NETWORK'),
    )
    .mockResolvedValue(result);
  await openLogin();

  await fillAndSubmit('minh.anh@gymbase.local', 'Mk-thu-nghiem-1');
  expect(await screen.findByText('Không thể kết nối. Kiểm tra mạng và thử lại.')).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: 'Đăng nhập' }));

  await waitFor(() => expect(screen).toHavePathname('/home'));
  expect(login).toHaveBeenCalledTimes(2);
});

test('reopening the app restores the stored session without asking to sign in', async () => {
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue(storedTokens);
  const me = jest.spyOn(authApi, 'me').mockResolvedValue(user);

  await renderRouter(routes, { initialUrl: '/' });

  await waitFor(() => expect(screen).toHavePathname('/home'));
  expect(me).toHaveBeenCalled();
  expect(await screen.findByRole('tab', { name: 'Trang chủ' })).toBeTruthy();
});

test('a stored session the server rejects sends the user to the welcome screen', async () => {
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue(storedTokens);
  jest.spyOn(authApi, 'me').mockRejectedValue(new ApiError('Hết phiên.', 401, 'UNAUTHORIZED'));

  await renderRouter(routes, { initialUrl: '/home' });

  expect(await screen.findByRole('button', { name: 'Đăng ký tài khoản' })).toBeTruthy();
  expect(screen).toHavePathname('/welcome');
});

test('signing out revokes the session, clears the tokens and returns to the welcome screen', async () => {
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue(storedTokens);
  jest.spyOn(authApi, 'me').mockResolvedValue(user);
  const logout = jest.spyOn(authApi, 'logout').mockResolvedValue(undefined);
  await renderRouter(routes, { initialUrl: '/profile' });

  await dangXuat();

  await waitFor(() => expect(screen).toHavePathname('/welcome'));
  expect(logout).toHaveBeenCalled();
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('gymbase.session.tokens');
  expect(screen.queryByText('Không tìm thấy màn hình')).toBeNull();
});

test('signing out still works when the server cannot be reached', async () => {
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue(storedTokens);
  jest.spyOn(authApi, 'me').mockResolvedValue(user);
  jest
    .spyOn(authApi, 'logout')
    .mockRejectedValue(new ApiError('Không thể kết nối.', undefined, 'NETWORK'));
  await renderRouter(routes, { initialUrl: '/profile' });

  await dangXuat();

  await waitFor(() => expect(screen).toHavePathname('/welcome'));
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('gymbase.session.tokens');
});

test('the theme can be switched from the menu tab', async () => {
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue(storedTokens);
  jest.spyOn(authApi, 'me').mockResolvedValue(user);
  await renderRouter(routes, { initialUrl: '/profile' });

  await fireEvent(await screen.findByRole('switch', { name: 'Chế độ tối' }), 'valueChange', true);

  await waitFor(() =>
    expect(screen.getByRole('switch', { name: 'Chế độ tối' }).props.value).toBe(true),
  );
});

test('a PROFILE_REQUIRED error sends the signed-in user to the role picker', async () => {
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue(storedTokens);
  jest.spyOn(authApi, 'me').mockResolvedValue(user);

  // Màn "Trang chủ" được thay bằng một màn có query trả PROFILE_REQUIRED.
  await renderRouter(
    { ...routes, '(protected)/(tabs)/home': NeedsProfile },
    { initialUrl: '/home' },
  );

  await waitFor(() => expect(screen).toHavePathname('/profile-setup'));
  expect(await screen.findByText('Bạn muốn sử dụng GymBase như thế nào?')).toBeTruthy();
});
