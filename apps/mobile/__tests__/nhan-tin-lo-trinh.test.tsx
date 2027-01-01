import { fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { ApiError } from '@/core/api/api-error';
import { getMobClient } from '@/core/api/mobile-client';
import { ChiTietCheckInBuaAnScreen } from '@/features/lo-trinh/screens/chi-tiet-check-in-bua-an-screen';
import { ChiTietLoTrinhHocVienScreen } from '@/features/lo-trinh/screens/chi-tiet-lo-trinh-hoc-vien-screen';
import { DanhGiaCheckInScreen } from '@/features/lo-trinh/screens/danh-gia-check-in-screen';
import { gaLapChiTietLoTrinh } from '../test-helpers/gia-lap-chi-tiet-lo-trinh';
import { checkInGia, choTai, gaLapCheckIn, veMan } from '../test-helpers/gia-lap-check-in';

// Animation chạy trên luồng UI của native; trong test dùng bản giả để giá trị đổi ngay (xem reanimated-mock.js).
// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  useRouter: () => ({ push: mockPush, back: jest.fn(), canGoBack: () => true }),
}));

beforeEach(() => {
  jest.useFakeTimers();
  mockPush.mockClear();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

async function bam(nhan: string) {
  await fireEvent.press(screen.getByLabelText(nhan));
  await choTai();
}

const chat = (params: object) => ({ pathname: '/chat', params });

/** Thêm vào server giả: PT của lộ trình `lt`, hoặc Nhóm chat của lộ trình đang mở. */
function themTraLoi(tra: (url: string) => { data: unknown } | undefined) {
  const get = jest.mocked(getMobClient().get);
  const goc = get.getMockImplementation()!;
  get.mockImplementation(async (url, cauHinh) => tra(url) ?? goc(url, cauHinh));
}

test('học viên bấm "Nhắn PT" thì mở chat với PT của lộ trình', async () => {
  gaLapCheckIn(checkInGia());
  themTraLoi((url) =>
    url === '/lo-trinh/lt' ? { data: { pt: { tai_khoan_id: 'pt-9' } } } : undefined,
  );
  await veMan(<ChiTietCheckInBuaAnScreen checkInId="ci" />);

  await bam('Nhắn PT');

  expect(mockPush).toHaveBeenCalledWith(chat({ nguoiNhanId: 'pt-9' }));
});

test('PT bấm "Nhắn tin học viên" thì mở chat với người gửi check-in', async () => {
  gaLapCheckIn(checkInGia({ duoc_danh_gia: true, sua_duoc: false }));
  await veMan(<DanhGiaCheckInScreen checkInId="ci" />);

  await bam('Nhắn tin học viên');

  expect(mockPush).toHaveBeenCalledWith(chat({ nguoiNhanId: 'hv' }));
});

describe('"Nhắn tin" ở chi tiết lộ trình học viên', () => {
  const lay = () => jest.mocked(getMobClient().get).mock.calls.map(([url]) => url);

  async function moVaBam(id: string, traNhom: () => { data: unknown }) {
    gaLapChiTietLoTrinh();
    themTraLoi((url) => (url === `/tin-nhan/hoi-thoai/lo-trinh/${id}` ? traNhom() : undefined));
    await veMan(<ChiTietLoTrinhHocVienScreen id={id} />);
    await bam('Nhắn tin');
  }

  test('lộ trình đơn mở chat riêng với học viên', async () => {
    await moVaBam('ql-1', () => ({ data: { id: 'khong-dung' } }));

    expect(mockPush).toHaveBeenCalledWith(chat({ nguoiNhanId: expect.any(String) }));
    expect(lay()).not.toContain('/tin-nhan/hoi-thoai/lo-trinh/ql-1');
  });

  test('lộ trình nhóm mở Nhóm chat', async () => {
    await moVaBam('ql-3', () => ({ data: { id: 'nhom-chat' } }));

    expect(mockPush).toHaveBeenCalledWith(chat({ id: 'nhom-chat' }));
  });

  test('chưa có Nhóm chat thì báo lỗi, không chuyển màn', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await moVaBam('ql-3', () => {
      throw new ApiError('Lộ trình chưa có nhóm chat.', 404);
    });

    expect(alert).toHaveBeenCalledWith('Không mở được tin nhắn', 'Lộ trình chưa có nhóm chat.');
    expect(mockPush).not.toHaveBeenCalled();
  });
});
