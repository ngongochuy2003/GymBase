import appJson from '../app.json';
import {
  dangKyHoiThoaiDangMo,
  idKenhAndroid,
  KENH_ANDROID,
  LOAI_THONG_BAO,
  setupNotificationChannelsAsync,
  xinQuyenThongBaoAsync,
  type NotificationAdapter,
} from '../src/shared/notifications';

function taoAdapter(quyen: { granted: boolean; canAskAgain?: boolean } = { granted: true }) {
  const adapter: jest.Mocked<NotificationAdapter> = {
    setNotificationHandler: jest.fn(),
    setNotificationChannelAsync: jest.fn().mockResolvedValue({}),
    deleteNotificationChannelAsync: jest.fn().mockResolvedValue(undefined),
    getPermissionsAsync: jest.fn().mockResolvedValue(quyen),
    requestPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
    getDevicePushTokenAsync: jest.fn(),
    addPushTokenListener: jest.fn(),
    addNotificationReceivedListener: jest.fn(),
    addNotificationResponseReceivedListener: jest.fn(),
    scheduleNotificationAsync: jest.fn(),
    getAllScheduledNotificationsAsync: jest.fn(),
    cancelScheduledNotificationAsync: jest.fn(),
  };
  return adapter;
}

describe('setupNotificationChannelsAsync', () => {
  it('tạo một kênh Android cho mỗi loại thông báo, mức theo thang của expo-notifications', async () => {
    const adapter = taoAdapter();

    await setupNotificationChannelsAsync(adapter, 'android');

    expect(adapter.setNotificationChannelAsync.mock.calls.map(([id]) => id).sort()).toEqual(
      LOAI_THONG_BAO.map((loai) => `${loai}_v2`).sort(),
    );
    // AndroidImportance: HIGH = 6 (hiện banner), DEFAULT = 5.
    expect(adapter.setNotificationChannelAsync).toHaveBeenCalledWith(
      'tin_nhan_v2',
      expect.objectContaining({ name: KENH_ANDROID.tin_nhan.name, importance: 6, lockscreenVisibility: 1 }),
    );
    expect(adapter.setNotificationChannelAsync).toHaveBeenCalledWith(
      'danh_gia_v2',
      expect.objectContaining({ importance: 5 }),
    );
    expect(adapter.setNotificationChannelAsync).toHaveBeenCalledWith(
      'loi_moi_ket_ban_v2',
      expect.objectContaining({ name: 'Lời mời kết bạn' }),
    );
  });

  it('xóa kênh của bản đầu (id là tên loại), máy không xóa được vẫn tạo đủ kênh mới', async () => {
    const adapter = taoAdapter();
    const xoaKenh = jest.fn(async (_id: string): Promise<void> => {
      throw new Error('không có kênh');
    });
    adapter.deleteNotificationChannelAsync = xoaKenh;

    await setupNotificationChannelsAsync(adapter, 'android');

    expect(xoaKenh.mock.calls.map(([id]) => id)).toEqual([...LOAI_THONG_BAO]);
    expect(adapter.setNotificationChannelAsync).toHaveBeenCalledTimes(LOAI_THONG_BAO.length);
  });

  it('kênh mặc định trong app.json là một kênh app có tạo', () => {
    const plugin = appJson.expo.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-notifications');
    expect(plugin?.[1]).toMatchObject({ defaultChannel: idKenhAndroid('tin_nhan') });
  });

  it('không đặt sound (chuỗi "default" bị Android coi là tên file âm thanh)', async () => {
    const adapter = taoAdapter();

    await setupNotificationChannelsAsync(adapter, 'android');

    for (const [, kenh] of adapter.setNotificationChannelAsync.mock.calls) {
      expect(kenh).not.toHaveProperty('sound');
    }
  });

  it('trên iOS chỉ cài cách hiện thông báo, không tạo kênh', async () => {
    const adapter = taoAdapter();

    await setupNotificationChannelsAsync(adapter, 'ios');

    expect(adapter.setNotificationHandler).toHaveBeenCalledTimes(1);
    expect(adapter.setNotificationChannelAsync).not.toHaveBeenCalled();
  });

  it('khi app đang mở vẫn hiện banner và vào danh sách thông báo', async () => {
    const adapter = taoAdapter();
    await setupNotificationChannelsAsync(adapter, 'ios');

    const handler = adapter.setNotificationHandler.mock.calls[0]?.[0] as {
      handleNotification(): Promise<Record<string, boolean>>;
    };

    await expect(handler.handleNotification()).resolves.toMatchObject({
      shouldShowBanner: true,
      shouldShowList: true,
    });
  });

  it('tin nhắn của hội thoại đang mở thì không hiện banner, không kêu; hội thoại khác vẫn hiện', async () => {
    const adapter = taoAdapter();
    await setupNotificationChannelsAsync(adapter, 'ios');
    const { handleNotification } = adapter.setNotificationHandler.mock.calls[0]![0] as {
      handleNotification(tb: unknown): Promise<Record<string, boolean>>;
    };
    const tinCua = (id: string) => ({
      request: {
        content: { data: { loai_thong_bao: 'tin_nhan', loai_doi_tuong: 'cuoc_tro_chuyen', doi_tuong_id: id } },
      },
    });
    const go = dangKyHoiThoaiDangMo(() => 'h1');

    await expect(handleNotification(tinCua('h1'))).resolves.toMatchObject({
      shouldShowBanner: false,
      shouldPlaySound: false,
    });
    await expect(handleNotification(tinCua('h2'))).resolves.toMatchObject({ shouldShowBanner: true });

    go();
    await expect(handleNotification(tinCua('h1'))).resolves.toMatchObject({ shouldShowBanner: true });
  });

  it('không có adapter (Jest, web) thì bỏ qua, không ném lỗi', async () => {
    await expect(setupNotificationChannelsAsync(null, 'android')).resolves.toBeUndefined();
  });
});

describe('xinQuyenThongBaoAsync', () => {
  it('đã có quyền thì không hỏi lại', async () => {
    const adapter = taoAdapter({ granted: true });

    await expect(xinQuyenThongBaoAsync(adapter)).resolves.toBe(true);
    expect(adapter.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('chưa có quyền thì xin và trả kết quả', async () => {
    const adapter = taoAdapter({ granted: false, canAskAgain: true });

    await expect(xinQuyenThongBaoAsync(adapter)).resolves.toBe(true);
    expect(adapter.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  });

  it('người dùng đã từ chối hẳn thì không hỏi nữa', async () => {
    const adapter = taoAdapter({ granted: false, canAskAgain: false });

    await expect(xinQuyenThongBaoAsync(adapter)).resolves.toBe(false);
    expect(adapter.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('không có adapter thì trả false', async () => {
    await expect(xinQuyenThongBaoAsync(null)).resolves.toBe(false);
  });
});
