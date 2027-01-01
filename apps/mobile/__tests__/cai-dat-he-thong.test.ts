import { Linking, Platform } from 'react-native';
import { laHangTatSanBieuNgu, moCaiDatThongBaoHeThongAsync } from '@/shared/notifications';

beforeEach(() => {
  jest.replaceProperty(Platform, 'OS', 'android');
});
afterEach(() => jest.restoreAllMocks());

test.each([
  ['realme', true],
  ['OPPO', true],
  ['Google', false],
])('hãng %s tắt sẵn biểu ngữ: %s', (Manufacturer, tatSan) => {
  jest
    .spyOn(Platform, 'constants', 'get')
    .mockReturnValue({ Manufacturer } as unknown as typeof Platform.constants);

  expect(laHangTatSanBieuNgu()).toBe(tatSan);
});

test('máy không có trang cài đặt thông báo thì mở trang thông tin ứng dụng', async () => {
  jest.spyOn(Linking, 'sendIntent').mockRejectedValue(new Error('không có'));
  const mo = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);

  await moCaiDatThongBaoHeThongAsync();

  expect(mo).toHaveBeenCalled();
});
