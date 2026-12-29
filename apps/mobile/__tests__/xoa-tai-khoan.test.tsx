import { Alert } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import * as RootLayout from '@/app/_layout';
import EntryRoute from '@/app/index';
import AuthLayout from '@/app/(auth)/_layout';
import WelcomeRoute from '@/app/(auth)/welcome';
import ProtectedLayout from '@/app/(protected)/_layout';
import XoaTaiKhoanRoute from '@/app/(protected)/xoa-tai-khoan';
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
  '(auth)/_layout': AuthLayout,
  '(auth)/welcome': WelcomeRoute,
  '(protected)/_layout': ProtectedLayout,
  '(protected)/xoa-tai-khoan': XoaTaiKhoanRoute,
};

afterEach(() => {
  jest.restoreAllMocks();
});

async function moMan(canMatKhau: boolean) {
  jest
    .mocked(SecureStore.getItemAsync)
    .mockResolvedValue(JSON.stringify({ accessToken: 'a', refreshToken: 'r' }));
  jest.spyOn(authApi, 'me').mockResolvedValue(user);
  jest.spyOn(authApi, 'cachXacNhanXoa').mockResolvedValue({ can_mat_khau: canMatKhau });
  await renderRouter(routes, { initialUrl: '/xoa-tai-khoan' });
  await screen.findByRole('button', { name: 'Xóa tài khoản vĩnh viễn' });
}

/** Bấm nút đỏ trong hộp hỏi lại của hệ điều hành. */
function dongYHopHoi() {
  return jest.spyOn(Alert, 'alert').mockImplementation((_tieuDe, _noiDung, nut) => {
    nut?.find((n) => n.style === 'destructive')?.onPress?.();
  });
}

async function xacNhan(nhan: string, giaTri: string) {
  await fireEvent.changeText(screen.getByLabelText(nhan), giaTri);
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'Xóa tài khoản vĩnh viễn' }));
  });
}

test('nhập mật khẩu, đồng ý thì xóa trên server rồi về màn chào', async () => {
  const xoa = jest.spyOn(authApi, 'xoaTaiKhoan').mockResolvedValue(undefined);
  dongYHopHoi();
  await moMan(true);

  await xacNhan('Mật khẩu hiện tại', 'MatKhau1!');

  expect(xoa).toHaveBeenCalledWith({ mat_khau: 'MatKhau1!' });
  await waitFor(() => expect(screen).toHavePathname('/welcome'));
});

test('sai mật khẩu thì giữ phiên và báo lỗi tại ô nhập', async () => {
  jest.spyOn(authApi, 'xoaTaiKhoan').mockRejectedValue(
    new ApiError('Thông tin chưa hợp lệ.', 400, 'VALIDATION', {
      mat_khau: ['Mật khẩu không đúng.'],
    }),
  );
  dongYHopHoi();
  await moMan(true);

  await xacNhan('Mật khẩu hiện tại', 'sai');

  expect(await screen.findByText('Mật khẩu không đúng.')).toBeTruthy();
  expect(screen).toHavePathname('/xoa-tai-khoan');
});

test('tài khoản chỉ dùng Google phải gõ XOA mới gọi máy chủ', async () => {
  const xoa = jest.spyOn(authApi, 'xoaTaiKhoan').mockResolvedValue(undefined);
  dongYHopHoi();
  await moMan(false);

  await xacNhan('Gõ XOA để xác nhận', 'xo');
  expect(xoa).not.toHaveBeenCalled();

  await xacNhan('Gõ XOA để xác nhận', 'xoa');
  expect(xoa).toHaveBeenCalledWith({ xac_nhan: 'xoa' });
});
