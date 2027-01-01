import { donThongBaoDaDocAsync, donThongBaoHoiThoaiAsync, type NotificationAdapter } from '@/shared/notifications';

const dong = (identifier: string, data?: Record<string, unknown>) => ({
  request: { identifier, content: { data } },
});

const taoAdapter = (dangHien: ReturnType<typeof dong>[]) => ({
  getPresentedNotificationsAsync: jest.fn().mockResolvedValue(dangHien),
  dismissNotificationAsync: jest.fn().mockResolvedValue(undefined),
});

test('đọc hội thoại: dọn thông báo của đúng hội thoại đó, cả loại hiện lúc app ở nền', async () => {
  const adapter = taoAdapter([
    dong('expo-notifications://foreign_notifications?tag=tin_nhan%3Ah1&id=0'),
    dong('m2', { loai_thong_bao: 'tin_nhan', doi_tuong_id: 'h1' }),
    dong('expo-notifications://foreign_notifications?tag=tin_nhan%3Ah2&id=0'),
    dong('nhac-an', { loai_thong_bao: 'nhac_an', doi_tuong_id: 'n1' }),
  ]);

  await donThongBaoHoiThoaiAsync('h1', adapter as unknown as NotificationAdapter);

  expect(adapter.dismissNotificationAsync.mock.calls.map(([ma]) => ma)).toEqual([
    'expo-notifications://foreign_notifications?tag=tin_nhan%3Ah1&id=0',
    'm2',
  ]);
});

test('máy không đọc được khay thông báo: bỏ qua, không ném lỗi', async () => {
  const adapter = taoAdapter([]);
  adapter.getPresentedNotificationsAsync.mockRejectedValue(new Error('không hỗ trợ'));

  await expect(
    donThongBaoHoiThoaiAsync('h1', adapter as unknown as NotificationAdapter),
  ).resolves.toBeUndefined();
});

describe('đọc trong hộp thư', () => {
  const KHAY = [
    dong('expo-notifications://foreign_notifications?tag=thong_bao%3Atb1&id=0'),
    dong('expo-notifications://foreign_notifications?tag=thong_bao%3Atb2&id=0'),
    dong('m3', { loai_thong_bao: 'check_in', thong_bao_id: 'tb3' }),
    dong('expo-notifications://foreign_notifications?tag=tin_nhan%3Ah1&id=0'),
    dong('m4', { loai_thong_bao: 'tin_nhan', thong_bao_id: 'tb4' }),
    dong('nhac-an', { loai_thong_bao: 'nhac_an', nhiem_vu_id: 'n1' }),
  ];
  const daGo = (adapter: ReturnType<typeof taoAdapter>) =>
    adapter.dismissNotificationAsync.mock.calls.map(([ma]) => ma);

  test('một dòng: chỉ gỡ thẻ của dòng đó', async () => {
    const adapter = taoAdapter(KHAY);
    await donThongBaoDaDocAsync('tb1', adapter as unknown as NotificationAdapter);
    await donThongBaoDaDocAsync('tb3', adapter as unknown as NotificationAdapter);
    expect(daGo(adapter)).toEqual([KHAY[0]!.request.identifier, 'm3']);
  });

  test('đọc tất cả: gỡ mọi thẻ của hộp thư, giữ tin nhắn và nhắc giờ', async () => {
    const adapter = taoAdapter(KHAY);
    await donThongBaoDaDocAsync(undefined, adapter as unknown as NotificationAdapter);
    expect(daGo(adapter)).toEqual([KHAY[0]!.request.identifier, KHAY[1]!.request.identifier, 'm3']);
  });
});
