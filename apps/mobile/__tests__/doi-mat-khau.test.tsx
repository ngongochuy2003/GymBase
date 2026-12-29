import { Alert } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import * as RootLayout from '@/app/_layout';
import EntryRoute from '@/app/index';
import ProtectedLayout from '@/app/(protected)/_layout';
import DoiMatKhauRoute from '@/app/(protected)/doi-mat-khau';
import { ApiError } from '@/core/api/api-error';
import { authApi } from '@/core/api/auth-api';
import type { AuthUser } from '@/core/auth/types';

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
const routes = {
  _layout: RootLayout,
  index: EntryRoute,
  '(protected)/_layout': ProtectedLayout,
  '(protected)/doi-mat-khau': DoiMatKhauRoute,
};

afterEach(() => {
  jest.restoreAllMocks();
});

async function moMan() {
  jest
    .mocked(SecureStore.getItemAsync)
    .mockResolvedValue(JSON.stringify({ accessToken: 'a', refreshToken: 'r' }));
  jest.spyOn(authApi, 'me').mockResolvedValue(user);
  await renderRouter(routes, { initialUrl: '/doi-mat-khau' });
  await screen.findByLabelText('Mật khẩu hiện tại');
}

async function dienVaLuu(cu: string, moi: string, nhapLai = moi) {
  await fireEvent.changeText(screen.getByLabelText('Mật khẩu hiện tại'), cu);
  await fireEvent.changeText(screen.getByLabelText('Mật khẩu mới'), moi);
  await fireEvent.changeText(screen.getByLabelText('Nhập lại mật khẩu mới'), nhapLai);
  await fireEvent.press(screen.getByRole('button', { name: 'Cập nhật mật khẩu' }));
}

test('đổi mật khẩu gửi mật khẩu cũ và mới rồi báo thành công', async () => {
  const doi = jest.spyOn(authApi, 'doiMatKhau').mockResolvedValue(undefined);
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await moMan();

  await dienVaLuu('MatKhauCu1!', 'MatKhauMoi2!');

  await waitFor(() => expect(alert).toHaveBeenCalledWith('Đã đổi mật khẩu', expect.any(String)));
  expect(doi).toHaveBeenCalledWith({ mat_khau_cu: 'MatKhauCu1!', mat_khau_moi: 'MatKhauMoi2!' });
});

test('mật khẩu hiện tại sai thì báo lỗi ngay tại ô đó', async () => {
  jest.spyOn(authApi, 'doiMatKhau').mockRejectedValue(
    new ApiError('Thông tin chưa hợp lệ.', 400, 'VALIDATION', {
      mat_khau_cu: ['Mật khẩu hiện tại không đúng.'],
    }),
  );
  await moMan();

  await dienVaLuu('sai-mat-khau', 'MatKhauMoi2!');

  expect(await screen.findByText('Mật khẩu hiện tại không đúng.')).toBeTruthy();
});

test('nhập lại không khớp thì không gọi máy chủ', async () => {
  const doi = jest.spyOn(authApi, 'doiMatKhau');
  await moMan();

  await dienVaLuu('MatKhauCu1!', 'MatKhauMoi2!', 'MatKhauMoi3!');

  expect(await screen.findByText('Mật khẩu nhập lại không khớp.')).toBeTruthy();
  expect(doi).not.toHaveBeenCalled();
});
