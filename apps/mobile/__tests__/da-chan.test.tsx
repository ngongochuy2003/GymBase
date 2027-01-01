import { Alert } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import * as RootLayout from '@/app/_layout';
import EntryRoute from '@/app/index';
import ProtectedLayout from '@/app/(protected)/_layout';
import DaChanRoute from '@/app/(protected)/da-chan';
import { authApi } from '@/core/api/auth-api';
import { ketNoiApi } from '@/features/ket-noi';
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
  '(protected)/da-chan': DaChanRoute,
};

const nguoi = { tai_khoan_id: 'tk-1', ten_hien_thi: 'Trần Bình', anh_dai_dien_tep_tin_id: null };

afterEach(() => {
  jest.restoreAllMocks();
});

async function moMan() {
  jest
    .mocked(SecureStore.getItemAsync)
    .mockResolvedValue(JSON.stringify({ accessToken: 'a', refreshToken: 'r' }));
  jest.spyOn(authApi, 'me').mockResolvedValue(user);
  await renderRouter(routes, { initialUrl: '/da-chan' });
}

test('hiện người đã chặn lấy từ máy chủ, bỏ chặn thì biến mất khỏi danh sách', async () => {
  jest.spyOn(ketNoiApi, 'layDaChan').mockResolvedValueOnce([nguoi]).mockResolvedValue([]);
  const boChan = jest.spyOn(ketNoiApi, 'boChanTaiKhoan').mockResolvedValue({} as never);
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, nut) => {
    nut?.find((n) => n.text === 'Bỏ chặn')?.onPress?.();
  });
  await moMan();

  await fireEvent.press(await screen.findByRole('button', { name: 'Bỏ chặn Trần Bình' }));

  expect(await screen.findByText('Bạn chưa chặn ai.')).toBeTruthy();
  expect(boChan).toHaveBeenCalledWith('tk-1');
});
