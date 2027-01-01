import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { ManGoiDen } from '@/features/cuoc-goi/components/man-goi-den';

let mockTrangThai: Record<string, unknown>;
const mockBo = { nghe: jest.fn(async () => undefined), tuChoi: jest.fn(async () => undefined) };
jest.mock('@/features/cuoc-goi/runtime', () => ({
  useCuocGoi: () => mockTrangThai,
  layBoDieuKhienCuocGoi: () => mockBo,
}));

beforeEach(() => {
  jest.clearAllMocks();
  jest.replaceProperty(Platform, 'OS', 'android');
  mockTrangThai = { pha: 'do_chuong_den', tenDoiPhuong: 'An', loai: 'thoai', mic: true, camera: false };
});
afterEach(() => jest.restoreAllMocks());

test('đang đổ chuông: hiện tên người gọi, bấm Nghe và Từ chối', async () => {
  await render(<ManGoiDen />);

  expect(screen.getByText('An')).toBeTruthy();
  expect(screen.getByText('Cuộc gọi đến')).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Nghe' })));
  await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Từ chối' })));

  expect(mockBo.nghe).toHaveBeenCalledTimes(1);
  expect(mockBo.tuChoi).toHaveBeenCalledTimes(1);
});

test('cuộc gọi video ghi rõ là video', async () => {
  mockTrangThai.loai = 'video';
  await render(<ManGoiDen />);

  expect(screen.getByText('Gọi video')).toBeTruthy();
});

test.each(['khong', 'dang_goi_di', 'dang_nghe', 'dang_noi', 'ket_thuc'])('pha %s: không hiện', async (pha) => {
  mockTrangThai.pha = pha;
  await render(<ManGoiDen />);

  expect(screen.queryByText('Cuộc gọi đến')).toBeNull();
});

test('iOS dùng màn CallKit, không hiện thêm', async () => {
  jest.replaceProperty(Platform, 'OS', 'ios');
  await render(<ManGoiDen />);

  expect(screen.queryByText('Cuộc gọi đến')).toBeNull();
});
