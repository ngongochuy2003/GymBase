import { act, fireEvent, screen } from '@testing-library/react-native';
import { Linking, PermissionsAndroid, Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { NhacQuyenCuocGoi } from '@/features/cai-dat/components/nhac-quyen-cuoc-goi';
import { datNotificationAdapterChoTest, type NotificationAdapter } from '@/shared/notifications';
import { canHienQuyenCuocGoiAsync, layQuyenCuocGoiAsync } from '@/shared/quyen/quyen-cuoc-goi';
import { choTai, veMan } from '../test-helpers/gia-lap-check-in';

const mockMay = {
  layTrangThai: jest.fn(),
  moHienTrenUngDungKhac: jest.fn(),
  moThongBaoToanManHinh: jest.fn(),
};
let mockCoModule = true;
jest.mock('expo', () => ({
  ...jest.requireActual('expo'),
  requireOptionalNativeModule: (ten: string) =>
    ten === 'QuyenCuocGoi' && mockCoModule ? mockMay : null,
}));
let mockPha = 'khong';
jest.mock('@/features/cuoc-goi', () => ({ useCuocGoi: () => ({ pha: mockPha }) }));

function datMay({
  hang = 'Google',
  thongBao = true,
  micro = true,
  hienTren = true,
  toanManHinh = null as boolean | null,
} = {}) {
  jest
    .spyOn(Platform, 'constants', 'get')
    .mockReturnValue({ Manufacturer: hang } as unknown as typeof Platform.constants);
  datNotificationAdapterChoTest({
    getPermissionsAsync: jest.fn().mockResolvedValue({ granted: thongBao }),
  } as unknown as NotificationAdapter);
  jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(micro);
  mockMay.layTrangThai.mockReturnValue({
    hienTrenUngDungKhac: hienTren,
    thongBaoToanManHinh: toanManHinh,
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  const kho = new Map<string, string>();
  jest.spyOn(SecureStore, 'getItemAsync').mockImplementation(async (k) => kho.get(k) ?? null);
  jest.spyOn(SecureStore, 'setItemAsync').mockImplementation(async (k, v) => void kho.set(k, v));
  jest.replaceProperty(Platform, 'OS', 'android');
  mockCoModule = true;
  mockPha = 'khong';
  mockMay.moHienTrenUngDungKhac.mockReturnValue(true);
});
afterEach(() => {
  datNotificationAdapterChoTest(undefined);
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const TIEU_DE = 'Để không lỡ cuộc gọi';
const maCua = async () => (await layQuyenCuocGoiAsync()).map((m) => m.ma);

test('máy thường chỉ có các quyền đọc được; Android 14 có thêm thông báo toàn màn hình', async () => {
  datMay();
  expect(await maCua()).toEqual(['thong_bao', 'micro', 'may_anh', 'tren_ung_dung_khac']);

  datMay({ toanManHinh: false });
  expect(await maCua()).toContain('toan_man_hinh');
});

test('hãng tắt sẵn thông báo nổi có thêm ba mục phải tự kiểm tra', async () => {
  datMay({ hang: 'realme' });

  const khongRo = (await layQuyenCuocGoiAsync()).filter((m) => m.trangThai === 'khong_ro');

  expect(khongRo.map((m) => m.ma)).toEqual(['tu_khoi_chay', 'bieu_ngu', 'tren_man_hinh_khoa']);
});

test.each([
  ['iOS', () => jest.replaceProperty(Platform, 'OS', 'ios')],
  ['bản app chưa có module native', () => void (mockCoModule = false)],
  ['đã bật đủ', () => undefined],
])('%s: không tự hiện', async (_ten, chuanBi) => {
  datMay();
  chuanBi();

  expect(await canHienQuyenCuocGoiAsync()).toBe(false);
});

test('còn quyền chưa bật: tự hiện đúng một lần sau khi hỏi quyền thông báo', async () => {
  datMay({ micro: false });
  await veMan(<NhacQuyenCuocGoi sanSang={false} />);
  expect(screen.queryByText(TIEU_DE)).toBeNull();
  await screen.unmount();

  await veMan(<NhacQuyenCuocGoi sanSang />);
  expect(screen.getByText(TIEU_DE)).toBeTruthy();
  expect(screen.getByLabelText('Micro, Chưa bật')).toBeTruthy();
  expect(screen.getByLabelText('Thông báo, Đã bật')).toBeTruthy();
  await act(async () => void fireEvent.press(screen.getByText('Tiếp tục')));
  expect(screen.queryByText(TIEU_DE)).toBeNull();
  await screen.unmount();

  await veMan(<NhacQuyenCuocGoi sanSang />);
  expect(screen.queryByText(TIEU_DE)).toBeNull();
});

test('đang có cuộc gọi thì nhường chỗ cho màn gọi', async () => {
  datMay({ micro: false });
  mockPha = 'do_chuong_den';

  await veMan(<NhacQuyenCuocGoi sanSang />);

  expect(screen.queryByText(TIEU_DE)).toBeNull();
});

test('bấm một mục thì mở đúng trang cài đặt và đọc lại trạng thái', async () => {
  datMay({ hienTren: false });
  await veMan(<NhacQuyenCuocGoi sanSang />);
  mockMay.moHienTrenUngDungKhac.mockImplementation(() => {
    datMay({ hienTren: true });
    return true;
  });

  await act(async () => void fireEvent.press(screen.getByLabelText('Hiển thị trên ứng dụng khác, Chưa bật')));
  await choTai();

  expect(mockMay.moHienTrenUngDungKhac).toHaveBeenCalled();
  expect(screen.getByLabelText('Hiển thị trên ứng dụng khác, Đã bật')).toBeTruthy();
});

test('đã từ chối hẳn micro thì mở cài đặt của app', async () => {
  datMay({ micro: false });
  jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue('never_ask_again');
  const moCaiDat = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);

  await (await layQuyenCuocGoiAsync()).find((m) => m.ma === 'micro')?.mo();

  expect(moCaiDat).toHaveBeenCalled();
});
