import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import * as RootLayout from '@/app/_layout';
import EntryRoute from '@/app/index';
import AuthLayout from '@/app/(auth)/_layout';
import LoginRoute from '@/app/(auth)/login';
import BiKhoaRoute from '@/app/(auth)/tai-khoan-bi-khoa';
import WelcomeRoute from '@/app/(auth)/welcome';
import { ApiError } from '@/core/api/api-error';
import { authApi, type TinhTrangKhoa } from '@/core/api/auth-api';

const routes = {
  _layout: RootLayout,
  index: EntryRoute,
  '(auth)/_layout': AuthLayout,
  '(auth)/welcome': WelcomeRoute,
  '(auth)/login': LoginRoute,
  '(auth)/tai-khoan-bi-khoa': BiKhoaRoute,
};

const tinhTrang = (khang_cao: TinhTrangKhoa['khang_cao']): TinhTrangKhoa => ({
  bi_khoa: true,
  ly_do_khoa: 'Đăng tin rác',
  ngay_khoa: '2026-12-28T00:00:00Z',
  khang_cao,
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('đăng nhập tài khoản bị khóa mở màn báo khóa và gửi được yêu cầu', async () => {
  jest.spyOn(authApi, 'login').mockRejectedValue(
    new ApiError('Tài khoản của bạn đang bị khóa.', 401, 'AUTH_ACCOUNT_LOCKED', {
      ma_khang_cao: ['ma-thu'],
    }),
  );
  const xem = jest.spyOn(authApi, 'tinhTrangKhoa').mockResolvedValueOnce(tinhTrang(null));
  xem.mockResolvedValue(
    tinhTrang({
      noi_dung: 'Xin mở lại',
      trang_thai: 'cho_duyet',
      phan_hoi: null,
      ngay_tao: '2026-12-29T00:00:00Z',
    }),
  );
  const gui = jest.spyOn(authApi, 'guiKhangCao').mockResolvedValue();
  await renderRouter(routes, { initialUrl: '/login' });

  await fireEvent.changeText(await screen.findByLabelText('Email'), 'a@gymbase.test');
  await fireEvent.changeText(screen.getByLabelText('Mật khẩu'), 'Mk-thu-nghiem-1');
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'Đăng nhập' }));
  });

  expect(await screen.findByText('Lý do: Đăng tin rác')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Nội dung yêu cầu hỗ trợ'), ' Xin mở lại ');
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'Gửi yêu cầu' }));
  });

  expect(gui).toHaveBeenCalledWith('ma-thu', 'Xin mở lại');
  expect(await screen.findByText(/đang chờ duyệt/)).toBeOnTheScreen();
});
