import { render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  datNotificationAdapterChoTest,
  ThongBaoSync,
  type NotificationAdapter,
  type PhanHoiThongBao,
} from '../src/shared/notifications';
import { dangKyHoiThoaiDangMo } from '../src/shared/notifications/hoi-thoai-dang-mo';

const mockDanhDauDaDoc = jest.fn(async (_id: string) => undefined);
jest.mock('../src/shared/notifications/thong-bao-api', () => ({
  thongBaoApi: { danhDauDaDoc: (id: string) => mockDanhDauDaDoc(id) },
}));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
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
  const client = new QueryClient();
  const ketQua = await render(
    <QueryClientProvider client={client}>
      <ThongBaoSync />
    </QueryClientProvider>,
  );
  montados.push(ketQua);
  return { client };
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

  it('bấm thông báo của hộp thư thì đánh dấu đã đọc; nhắc giờ trên máy không có mã thì không gọi', async () => {
    const { adapter, bam } = taoAdapter(null);
    datNotificationAdapterChoTest(adapter);
    await ve();
    const coMa = phanHoi('a2', 'ci9');
    coMa.notification!.request!.content!.data!.thong_bao_id = 'tb-1';

    bam(phanHoi('a1', 'ci8'));
    expect(mockDanhDauDaDoc).not.toHaveBeenCalled();
    bam(coMa);

    expect(mockDanhDauDaDoc).toHaveBeenCalledWith('tb-1');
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

  it('bấm khi app tắt hẳn mà sự kiện bấm cũng tới: chỉ mở một màn', async () => {
    const { adapter, bam } = taoAdapter(phanHoi('b2', 'ci3'));
    datNotificationAdapterChoTest(adapter);
    await ve();
    bam(phanHoi('b2', 'ci3'));

    await waitFor(() => expect(mockPush).toHaveBeenCalled());
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it('bấm thông báo tin nhắn của hội thoại đang mở thì không chồng thêm màn', async () => {
    const { adapter, bam } = taoAdapter(null);
    datNotificationAdapterChoTest(adapter);
    const go = dangKyHoiThoaiDangMo(() => 'ht1');
    await ve();
    const tinNhan = (ma: string, hoiThoai: string) => {
      const p = phanHoi(ma, hoiThoai);
      Object.assign(p.notification!.request!.content!.data!, {
        loai_thong_bao: 'tin_nhan',
        loai_doi_tuong: 'hoi_thoai',
      });
      return p;
    };

    bam(tinNhan('tn-1', 'ht1'));
    await new Promise<void>((resolve) => setImmediate(() => resolve()));
    expect(mockPush).not.toHaveBeenCalled();

    bam(tinNhan('tn-2', 'ht2'));
    await waitFor(() => expect(mockPush).toHaveBeenCalledTimes(1));
    go();
  });

  it('nhận push thì làm mới cả trạng thái kết bạn đang hiện', async () => {
    const { adapter } = taoAdapter(null);
    datNotificationAdapterChoTest(adapter);
    const { client } = await ve();
    const khoa = ['ket-noi', 'trang-thai', 'u2'];
    client.setQueryData(khoa, { trang_thai_ket_ban: 'da_gui' });

    const nhanPush = (adapter.addNotificationReceivedListener as jest.Mock).mock.calls[0][0] as () => void;
    nhanPush();

    expect(client.getQueryState(khoa)?.isInvalidated).toBe(true);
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
