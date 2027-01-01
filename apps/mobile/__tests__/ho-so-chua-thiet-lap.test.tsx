import * as SecureStore from 'expo-secure-store';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import * as RootLayout from '@/app/_layout';
import EntryRoute from '@/app/index';
import ProtectedLayout from '@/app/(protected)/_layout';
import ChinhSuaHoSoRoute from '@/app/(protected)/chinh-sua-ho-so';
import HoSoRoute from '@/app/(protected)/ho-so';
import ProfileSetupRoute from '@/app/(protected)/profile-setup';
import { ApiError } from '@/core/api/api-error';
import { authApi } from '@/core/api/auth-api';
import type { AuthUser } from '@/core/auth/types';
import { profileApi } from '@/features/profile';

/** Tài khoản đã bấm "Bỏ qua, vào Trang chủ" ở onboarding nên chưa có hồ sơ. */
const user: AuthUser = {
  id: '0193f0a0-0000-7000-8000-000000000021',
  ho_ten: 'Minh Anh',
  email: 'minh.anh@gymbase.local',
  so_dien_thoai: '0912345678',
  vai_tro: 'User',
  dang_hoat_dong: true,
  ngay_tao: '2026-11-13T00:00:00Z',
  ngay_chinh_sua: null,
  is_dang_nhap_lan_dau: false,
};
const NGUOI_KHAC = '0193f0a0-0000-7000-8000-000000000022';

const routes = {
  _layout: RootLayout,
  index: EntryRoute,
  '(protected)/_layout': ProtectedLayout,
  '(protected)/ho-so': HoSoRoute,
  '(protected)/chinh-sua-ho-so': ChinhSuaHoSoRoute,
  '(protected)/profile-setup/index': ProfileSetupRoute,
};

const TIEU_DE_THIET_LAP = 'Bạn muốn sử dụng GymBase như thế nào?';
const chuaCoHoSo = () =>
  new ApiError('Không tìm thấy hồ sơ người dùng.', 404, 'PROFILE_NOT_FOUND');

afterEach(() => {
  jest.restoreAllMocks();
});

async function moMan(url: string) {
  jest
    .mocked(SecureStore.getItemAsync)
    .mockResolvedValue(JSON.stringify({ accessToken: 'a', refreshToken: 'r' }));
  jest.spyOn(authApi, 'me').mockResolvedValue(user);
  await renderRouter(routes, { initialUrl: url });
}

test('trang cá nhân của mình khi chưa có hồ sơ: mời thiết lập thay vì báo lỗi tải', async () => {
  jest.spyOn(profileApi, 'getCongKhai').mockRejectedValue(chuaCoHoSo());
  await moMan('/ho-so');

  expect(await screen.findByText('Bạn chưa thiết lập hồ sơ.')).toBeTruthy();
  expect(screen.queryByText('Không tải được hồ sơ người dùng.')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Thử lại' })).toBeNull();

  await fireEvent.press(screen.getByRole('button', { name: 'Thiết lập hồ sơ' }));

  await waitFor(() => expect(screen).toHavePathname('/profile-setup'));
  expect(await screen.findByText(TIEU_DE_THIET_LAP)).toBeTruthy();
});

test('hồ sơ của người khác chưa thiết lập: nói rõ lý do, không có nút thử lại hay thiết lập', async () => {
  jest.spyOn(profileApi, 'getCongKhai').mockRejectedValue(chuaCoHoSo());
  await moMan(`/ho-so?taiKhoanId=${NGUOI_KHAC}`);

  expect(await screen.findByText('Người dùng này chưa thiết lập hồ sơ.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Thử lại' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Thiết lập hồ sơ' })).toBeNull();
});

test('hồ sơ của người đã chặn nhau: báo không xem được', async () => {
  jest
    .spyOn(profileApi, 'getCongKhai')
    .mockRejectedValue(new ApiError('Không thể xem hồ sơ này.', 403, 'USER_BLOCKED'));
  await moMan(`/ho-so?taiKhoanId=${NGUOI_KHAC}`);

  expect(await screen.findByText('Không thể xem hồ sơ này.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Thử lại' })).toBeNull();
});

test('lỗi mạng khi tải hồ sơ vẫn cho thử lại', async () => {
  jest.spyOn(profileApi, 'getCongKhai').mockRejectedValue(new ApiError('Mất kết nối.'));
  await moMan(`/ho-so?taiKhoanId=${NGUOI_KHAC}`);

  expect(await screen.findByText('Không tải được hồ sơ người dùng.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Thử lại' })).toBeTruthy();
});

test('mở "Chỉnh sửa hồ sơ" khi chưa có hồ sơ thì chuyển sang bước thiết lập, không quay vòng mãi', async () => {
  jest.spyOn(profileApi, 'get').mockRejectedValue(chuaCoHoSo());
  await moMan('/chinh-sua-ho-so');

  await waitFor(() => expect(screen).toHavePathname('/profile-setup'));
  expect(await screen.findByText(TIEU_DE_THIET_LAP)).toBeTruthy();
});

test('"Chỉnh sửa hồ sơ" tải lỗi thì báo lỗi và cho thử lại', async () => {
  jest.spyOn(profileApi, 'get').mockRejectedValue(new ApiError('Mất kết nối.'));
  await moMan('/chinh-sua-ho-so');

  expect(await screen.findByText('Không tải được hồ sơ của bạn.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Thử lại' })).toBeTruthy();
});
