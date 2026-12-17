import { render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  datNotificationAdapterChoTest,
  ThongBaoSync,
  type NotificationAdapter,
  type PhanHoiThongBao,
} from '../src/shared/notifications';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

jest.mock('../src/shared/notifications/thiet-bi', () => ({
  dongBoThietBiAsync: jest.fn().mockResolvedValue({ daDangKy: true, coToken: false, token: null }),
}));
jest.mock('../src/shared/notifications/notification-service', () => ({
  setupNotificationChannelsAsync: jest.fn().mockResolvedValue(undefined),
  xinQuyenThongBaoAsync: jest.fn().mockResolvedValue(undefined),
}));

const phanHoi = (identifier: string, doiTuongId: string): PhanHoiThongBao => ({
  notification: {
    request: {
      identifier,
      content: {
        data: {
          loai_thong_bao: 'check_in',
          loai_doi_tuong: 'nhat_ky_hoat_dong',
          doi_tuong_id: doiTuongId,
        },
      },
    },
  },
});

function taoAdapter(lanBamCuoi: PhanHoiThongBao | null) {
  let nghe: ((p: PhanHoiThongBao) => void) | undefined;
  const adapter = {
    setNotificationHandler: jest.fn(),
    setNotificationChannelAsync: jest.fn(),
    getPermissionsAsync: jest.fn(),
    requestPermissionsAsync: jest.fn(),
    getDevicePushTokenAsync: jest.fn(),
    addPushTokenListener: jest.fn(() => ({ remove: jest.fn() })),
    addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
    addNotificationResponseReceivedListener: jest.fn((l: (p: PhanHoiThongBao) => void) => {
      nghe = l;
      return { remove: jest.fn() };
    }),
    getLastNotificationResponseAsync: jest.fn().mockResolvedValue(lanBamCuoi),
    scheduleNotificationAsync: jest.fn(),
    getAllScheduledNotificationsAsync: jest.fn(),
    cancelScheduledNotificationAsync: jest.fn(),
  } as unknown as NotificationAdapter;
  return { adapter, bam: (p: PhanHoiThongBao) => nghe?.(p) };
}

const montados: { unmount(): void | Promise<void> }[] = [];
async function ve() {
  const ketQua = await render(
    <QueryClientProvider client={new QueryClient()}>
      <ThongBaoSync />
    </QueryClientProvider>,
  );
  montados.push(ketQua);
  return ketQua;
}

afterEach(async () => {
  // Gỡ hết trước khi trả adapter: component còn sống sẽ nạp lại adapter thật và đè adapter của test sau.
  for (const m of montados.splice(0)) {
    await m.unmount();
  }
  datNotificationAdapterChoTest(undefined);
  jest.clearAllMocks();
});

describe('ThongBaoSync: bấm thông báo', () => {
  it('bấm khi app đang chạy thì mở màn của đối tượng', async () => {
    const { adapter, bam } = taoAdapter(null);
    datNotificationAdapterChoTest(adapter);
    await ve();

    bam(phanHoi('a', 'ci1'));

    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/danh-gia-check-in',
        params: { checkInId: 'ci1' },
      }),
    );
  });

  it('bấm khi app tắt hẳn: đọc lần bấm cuối lúc vào app và mở màn, mount thêm lần nữa không mở lại', async () => {
    const { adapter } = taoAdapter(phanHoi('b', 'ci2'));
    datNotificationAdapterChoTest(adapter);
    await ve();

    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/danh-gia-check-in',
        params: { checkInId: 'ci2' },
      }),
    );
    expect(mockPush).toHaveBeenCalledTimes(1);

    await ve();
    await waitFor(() => expect(adapter.getLastNotificationResponseAsync).toHaveBeenCalledTimes(2));
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it('mở app bình thường (không có lần bấm nào) thì không điều hướng', async () => {
    const { adapter } = taoAdapter(null);
    datNotificationAdapterChoTest(adapter);
    await ve();

    await waitFor(() => expect(adapter.getLastNotificationResponseAsync).toHaveBeenCalled());
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('addPushTokenListener ném lỗi (Expo Go Android SDK 53+): không sập và vẫn nghe bấm thông báo', async () => {
    const { adapter, bam } = taoAdapter(null);
    (adapter.addPushTokenListener as jest.Mock).mockImplementation(() => {
      throw new Error('expo-notifications: Android Push notifications was removed from Expo Go');
    });
    datNotificationAdapterChoTest(adapter);
    await ve();

    bam(phanHoi('expo-go-1', 'ci3'));

    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/danh-gia-check-in',
        params: { checkInId: 'ci3' },
      }),
    );
  });
});
