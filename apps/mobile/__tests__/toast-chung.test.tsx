import { act, render, screen } from '@testing-library/react-native';
import { baoToast, ToastChung } from '@/shared/ui-kit';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('câu đã hiện không hiện lại khi layout dựng lại (đăng xuất rồi đăng nhập)', async () => {
  const lanDau = await render(<ToastChung />);
  await act(async () => baoToast('Đã lưu hồ sơ.'));
  expect(screen.getByText('Đã lưu hồ sơ.')).toBeTruthy();
  await lanDau.unmount();

  await render(<ToastChung />);

  expect(screen.queryByText('Đã lưu hồ sơ.')).toBeNull();
});

test('hai câu giống nhau liên tiếp vẫn hiện cả hai lần', async () => {
  await render(<ToastChung />);
  await act(async () => baoToast('Lỗi'));
  await act(async () => jest.advanceTimersByTime(3000));
  expect(screen.queryByText('Lỗi')).toBeNull();

  await act(async () => baoToast('Lỗi'));

  expect(screen.getByText('Lỗi')).toBeTruthy();
});
