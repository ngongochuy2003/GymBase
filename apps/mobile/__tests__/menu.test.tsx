import { Alert } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import * as RootLayout from '@/app/_layout';
import EntryRoute from '@/app/index';
import ProtectedLayout from '@/app/(protected)/_layout';
import TabsLayout from '@/app/(protected)/(tabs)/_layout';
import ProfileRoute from '@/app/(protected)/(tabs)/profile';
import XoaTaiKhoanRoute from '@/app/(protected)/xoa-tai-khoan';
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
  '(protected)/(tabs)/_layout': TabsLayout,
  '(protected)/(tabs)/profile': ProfileRoute,
};

test('bấm tiêu đề cụm thì thu gọn, bấm lần nữa thì mở lại', async () => {
  jest
    .mocked(SecureStore.getItemAsync)
    .mockResolvedValue(JSON.stringify({ accessToken: 'a', refreshToken: 'r' }));
  jest.spyOn(authApi, 'me').mockResolvedValue(user);
  await renderRouter(routes, { initialUrl: '/profile' });
  expect(await screen.findByRole('button', { name: 'Đổi mật khẩu' })).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: 'Cài đặt và quyền riêng tư' }));

  expect(screen.queryByRole('button', { name: 'Đổi mật khẩu' })).toBeNull();
  expect(screen.getByRole('link', { name: 'Điều khoản sử dụng' })).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: 'Cài đặt và quyền riêng tư' }));

  expect(screen.getByRole('button', { name: 'Đổi mật khẩu' })).toBeTruthy();
});

test('đang đăng xuất thì nút khóa lại, bấm nữa không hỏi thêm lần nào', async () => {
  jest
    .mocked(SecureStore.getItemAsync)
    .mockResolvedValue(JSON.stringify({ accessToken: 'a', refreshToken: 'r' }));
  jest.spyOn(authApi, 'me').mockResolvedValue(user);
  let traLoi!: (kq: undefined) => void;
  jest
    .spyOn(authApi, 'logout')
    .mockReturnValue(new Promise<undefined>((resolve) => (traLoi = resolve)));
  const hoi = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, nut) => {
    nut?.find((n) => n.style === 'destructive')?.onPress?.();
  });
  await renderRouter(routes, { initialUrl: '/profile' });

  await fireEvent.press(await screen.findByRole('button', { name: 'Đăng xuất' }));

  const nut = screen.getByRole('button', { name: 'Đăng xuất' });
  expect(nut).toBeDisabled();
  expect(nut).toBeBusy();
  await fireEvent.press(nut);
  expect(hoi).toHaveBeenCalledTimes(1);
  await act(async () => traLoi(undefined));
  hoi.mockRestore();
});

test('Menu có liên hệ hỗ trợ và mở màn xóa tài khoản ngay trong app', async () => {
  jest
    .mocked(SecureStore.getItemAsync)
    .mockResolvedValue(JSON.stringify({ accessToken: 'a', refreshToken: 'r' }));
  jest.spyOn(authApi, 'me').mockResolvedValue(user);
  jest.spyOn(authApi, 'cachXacNhanXoa').mockResolvedValue({ can_mat_khau: true });
  await renderRouter(
    { ...routes, '(protected)/xoa-tai-khoan': XoaTaiKhoanRoute },
    { initialUrl: '/profile' },
  );
  expect(await screen.findByRole('link', { name: 'Liên hệ hỗ trợ' })).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: 'Xóa tài khoản' }));

  expect(await screen.findByLabelText('Mật khẩu hiện tại')).toBeTruthy();
});
