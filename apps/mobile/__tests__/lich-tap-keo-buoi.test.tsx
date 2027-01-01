import { act, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';
import { Alert, ScrollView } from 'react-native';
import { ApiError } from '@/core/api/api-error';
import { getMobClient } from '@/core/api/mobile-client';
import type { BuoiLichTapDto } from '@/features/lo-trinh/api/lo-trinh-api';
import { LichTapScreen } from '@/features/lo-trinh/screens/lich-tap-screen';
import * as Haptics from 'expo-haptics';
import { AppProviders } from '@/providers/app-providers';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  router: { navigate: jest.fn() },
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
}));
jest.mock('@/core/auth/session', () => ({
  SessionProvider: ({ children }: PropsWithChildren) => children,
  useSession: () => ({ status: 'authenticated', user: { id: 'pt', ho_ten: 'Trần Đức Anh' } }),
}));
jest.mock('@/shared/notifications', () => ({
  useThongBaoHeader: () => ({ coChuaDoc: false, moThongBao: jest.fn() }),
}));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Medium: 'medium' },
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
}));
jest.mock('@/shared/components/main-tab-bar', () => ({ MainTabBar: () => null }));

const KHONG_GIA = [
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick',
  'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback',
  'performance', 'hrtime',
] as const;

configure({ asyncUtilTimeout: 5000 });
jest.setTimeout(20_000);

// Hôm nay: thứ Sáu 18/12/2026 giờ Việt Nam. Lưới tuần 14–20/12; vùng cuộn giả rộng 448 (7 cột 57,14 sau cột giờ 48), cao 1200.
const buoi = (ngay: string, phan: Partial<BuoiLichTapDto> = {}): BuoiLichTapDto => ({
  ngay,
  lo_trinh_id: 'lt-1',
  dong_id: `dong-${ngay}-${phan.gio_bat_dau ?? '17:30'}`,
  ten_lo_trinh: 'Lộ trình 1',
  loai_lo_trinh: 'don',
  trang_thai_lo_trinh: 'dang_hoat_dong',
  ten_buoi: 'Upper A',
  nhom_co: null,
  gio_bat_dau: '17:30',
  gio_ket_thuc: '18:30',
  thoi_luong_phut: 60,
  phien_ban: 3,
  bai_tap: [],
  hoc_vien: [{ tai_khoan_id: 'a', ten_hien_thi: 'Nguyễn Mai Anh', anh_dai_dien_url: null }],
  ...phan,
});

/** Tọa độ giữa ô của cột `cot` (0 = T2) và hàng giờ `gio`, trong vùng cuộn. */
const diem = (cot: number, gio: number) => ({ pageX: 48 + 57.14 * (cot + 0.5), pageY: (gio - 5) * 56 + 20 });

function gaLap(tatCa: BuoiLichTapDto[], ketQuaDoi: () => unknown = () => ({ data: { dong_id: 'dong-moi', phien_ban: 4 } })) {
  jest.spyOn(getMobClient(), 'get').mockImplementation(async (_url, config) => {
    const { tu, den } = config?.params as { tu: string; den: string };
    return { data: { buoi: tatCa.filter((b) => b.ngay >= tu && b.ngay <= den) } };
  });
  return jest.spyOn(getMobClient(), 'post').mockImplementation(async () => ketQuaDoi() as never);
}

const giaDongHo = (tinhInterval: boolean) =>
  jest.useFakeTimers({
    now: new Date('2026-12-18T11:15:00Z'),
    doNotFake: KHONG_GIA.filter((k) => !tinhInterval || (k !== 'setInterval' && k !== 'clearInterval')),
  });
beforeEach(() => giaDongHo(false));
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

/** Mở tab Tuần, đặt kích thước vùng kéo; trả vùng kéo. */
async function moLuoi(cao = 1200) {
  await render(<AppProviders><LichTapScreen /></AppProviders>);
  await fireEvent.press(screen.getByRole('tab', { name: 'Tuần' }));
  const vung = await screen.findByTestId('vung-keo');
  await fireEvent(vung, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 448, height: cao } } });
  return vung;
}
const nhanBuoi = async () => (await screen.findAllByLabelText(/^Buổi 17:30/))[0]!;
const keoDen = (vung: ReturnType<typeof screen.getByTestId>, d: { pageX: number; pageY: number }) =>
  fireEvent(vung, 'responderMove', { nativeEvent: d });
const tha = (vung: ReturnType<typeof screen.getByTestId>) => fireEvent(vung, 'responderRelease', { nativeEvent: {} });

describe('PT kéo thả buổi tập trong lưới tuần', () => {
  test('nhấn giữ rồi kéo hiện tên, ngày, giờ đích và tô ô; thả vào ô hợp lệ thì dời, có toast Hoàn tác', async () => {
    const post = gaLap([buoi('2026-12-19')]);
    const vung = await moLuoi();

    await fireEvent(await nhanBuoi(), 'longPress');
    await keoDen(vung, diem(6, 19));

    expect(within(screen.getByLabelText('Đích kéo')).getByText(/Nguyễn Mai Anh · .*20\/12 · 19:00/)).toBeTruthy();
    expect(screen.getByLabelText('Ô 20/12/2026 19:00').props.accessibilityHint).toBe('Ô đích hợp lệ');

    await tha(vung);

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/lo-trinh/lt-1/buoi-tap/dong-2026-12-19-17:30/doi', {
        ngay: '2026-12-20',
        gio: '19:00',
        phien_ban: 3,
      }),
    );
    expect(await screen.findByText(/^Đã dời /)).toBeTruthy();
    expect(screen.queryByLabelText('Đích kéo')).toBeNull();
    // Nhấc một nhịp, vào ô hợp lệ một nhịp, thả thành công một nhịp; không có rung từ chối.
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.selectionAsync).toHaveBeenCalled();
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.notificationAsync).toHaveBeenCalledWith('success');
  });

  test('đang lưu lần dời trước thì nhấn giữ buổi khác chỉ báo chờ, lưu xong mới kéo được', async () => {
    let traLoi!: (kq: unknown) => void;
    const post = gaLap(
      [buoi('2026-12-19'), buoi('2026-12-20', { gio_bat_dau: '09:00', gio_ket_thuc: '10:00' })],
      () => new Promise((resolve) => (traLoi = resolve)),
    );
    const vung = await moLuoi();
    await fireEvent(await nhanBuoi(), 'longPress');
    await keoDen(vung, diem(5, 20));
    await tha(vung);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));

    await fireEvent(screen.getByLabelText(/^Buổi 09:00/), 'longPress');

    expect(screen.queryByLabelText('Đích kéo')).toBeNull();
    expect(await screen.findByText('Đang lưu thay đổi trước, thử lại sau giây lát.')).toBeTruthy();

    await act(async () => traLoi({ data: { dong_id: 'dong-moi', phien_ban: 4 } }));
    expect(await screen.findByText(/^Đã dời /)).toBeTruthy();
    await fireEvent(screen.getByLabelText(/^Buổi 09:00/), 'longPress');
    expect(screen.getByLabelText('Đích kéo')).toBeTruthy();
  });

  test('tuần có buổi trước 05:00: ô đích tính theo hàng đầu mới của lưới', async () => {
    gaLap([buoi('2026-12-19'), buoi('2026-12-16', { gio_bat_dau: '03:30', gio_ket_thuc: '04:30' })]);
    const vung = await moLuoi();
    await fireEvent(await nhanBuoi(), 'longPress');

    // Lưới bắt đầu từ 03:00 nên hàng thứ 5 (từ 0) là 08:00.
    await keoDen(vung, { pageX: diem(6, 0).pageX, pageY: 5 * 56 + 20 });

    expect(screen.getByLabelText('Ô 20/12/2026 08:00').props.accessibilityHint).toBe('Ô đích hợp lệ');
  });

  test('đang giữ buổi thì ô trống thả được hiện dấu +, ô không thả được thì không; thả ra thì hết', async () => {
    gaLap([buoi('2026-12-19'), buoi('2026-12-20', { dong_id: 'cung-lo-trinh' }), buoi('2026-12-19', { dong_id: 'khac', lo_trinh_id: 'lt-khac', gio_bat_dau: '09:00', gio_ket_thuc: '10:00' })]);
    const vung = await moLuoi();
    const cong = (o: string) => within(screen.getByLabelText(o)).queryByText('+');
    await screen.findAllByLabelText(/^Buổi 17:30/);
    expect(screen.queryByText('+')).toBeNull();

    await fireEvent((await screen.findAllByLabelText(/^Buổi 17:30/))[0]!, 'longPress');

    expect(cong('Ô 19/12/2026 08:00')).toBeTruthy();
    expect(cong('Ô 19/12/2026 09:00')).toBeNull(); // đã có buổi
    expect(cong('Ô 18/12/2026 08:00')).toBeNull(); // hôm nay
    expect(cong('Ô 20/12/2026 08:00')).toBeNull(); // lộ trình này đã có buổi trong ngày

    await keoDen(vung, diem(6, 8));
    expect(screen.getByLabelText('Ô 20/12/2026 08:00').props.accessibilityHint).toBe('Ô đích không hợp lệ');
    await tha(vung);

    expect(screen.queryByText('+')).toBeNull();
    expect(await screen.findByText('Lộ trình này đã có buổi tập trong ngày đó.')).toBeTruthy();
  });

  test('kéo sang tuần khác: chuyển tuần rồi kéo ở tuần đó cũng gọi API với ngày của tuần đó', async () => {
    const post = gaLap([buoi('2026-12-19'), buoi('2026-12-26', { dong_id: 'dong-tuan-sau' })]);
    const vung = await moLuoi();
    await fireEvent.press(screen.getByLabelText('Tuần sau'));
    await fireEvent(await screen.findAllByLabelText(/^Buổi 17:30/).then((l) => l[0]!), 'longPress');

    await keoDen(vung, diem(0, 7));
    await tha(vung);

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/lo-trinh/lt-1/buoi-tap/dong-tuan-sau/doi', {
        ngay: '2026-12-21',
        gio: '07:00',
        phien_ban: 3,
      }),
    );
  });

  test.each([
    ['thả về ô cũ', (v: ReturnType<typeof screen.getByTestId>) => keoDen(v, diem(5, 17)).then(() => tha(v))],
    ['thả ngoài lưới (cột giờ)', (v: ReturnType<typeof screen.getByTestId>) => keoDen(v, { pageX: 10, pageY: 300 }).then(() => tha(v))],
    ['thả ngoài lưới (phía trên)', (v: ReturnType<typeof screen.getByTestId>) => keoDen(v, { pageX: 200, pageY: -30 }).then(() => tha(v))],
    ['hủy cử chỉ', (v: ReturnType<typeof screen.getByTestId>) => keoDen(v, diem(6, 19)).then(() => fireEvent(v, 'responderTerminate', { nativeEvent: {} }))],
  ])('%s: không gọi API, không đổi, bỏ trạng thái kéo', async (_ten, thucHien) => {
    const post = gaLap([buoi('2026-12-19')]);
    const vung = await moLuoi();
    await fireEvent(await nhanBuoi(), 'longPress');

    await thucHien(vung);

    expect(post).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Đích kéo')).toBeNull();
    expect(screen.queryByText(/^Đã dời /)).toBeNull();
  });

  test.each([
    ['hôm nay', 4, 19],
    ['quá khứ', 1, 19],
  ])('thả vào ô %s: tô báo lỗi, không gọi API, báo lý do', async (_ten, cot, gio) => {
    const post = gaLap([buoi('2026-12-19')]);
    const vung = await moLuoi();
    await fireEvent(await nhanBuoi(), 'longPress');

    await keoDen(vung, diem(cot, gio));
    expect(screen.getByLabelText(new RegExp(`^Ô ${cot === 4 ? '18' : '15'}/12/2026 19:00$`)).props.accessibilityHint).toBe(
      'Ô đích không hợp lệ',
    );
    await tha(vung);

    expect(post).not.toHaveBeenCalled();
    expect(await screen.findByText('Chỉ dời được sang ngày từ ngày mai.')).toBeTruthy();
  });

  test('buổi vượt 24:00 ở ô đích thì từ chối ngay', async () => {
    const post = gaLap([buoi('2026-12-19', { thoi_luong_phut: 90 })]);
    const vung = await moLuoi();
    await fireEvent(await nhanBuoi(), 'longPress');

    await keoDen(vung, diem(6, 23));
    await tha(vung);

    expect(post).not.toHaveBeenCalled();
    expect(await screen.findByText('Buổi tập phải kết thúc trước 24:00.')).toBeTruthy();
  });

  test('buổi đã qua, đang diễn ra, của hôm nay hoặc lộ trình đã đóng không kéo được', async () => {
    gaLap([
      buoi('2026-12-15'),
      buoi('2026-12-18', { gio_bat_dau: '18:00', gio_ket_thuc: '18:30', thoi_luong_phut: 30 }), // đang diễn ra
      buoi('2026-12-18', { gio_bat_dau: '20:00', gio_ket_thuc: '21:00' }), // hôm nay, sắp tới
      buoi('2026-12-20', { gio_bat_dau: '09:00', gio_ket_thuc: '10:00', trang_thai_lo_trinh: 'hoan_thanh' }),
    ]);
    await moLuoi();

    for (const nhan of [/^Buổi 17:30.*Đã qua/, /^Buổi 18:00.*Đang diễn ra/, /^Buổi 20:00/, /^Buổi 09:00/]) {
      await fireEvent((await screen.findAllByLabelText(nhan))[0]!, 'longPress');
      expect(screen.queryByLabelText('Đích kéo')).toBeNull();
    }
  });

  test('buổi bắt đầu trong lúc kéo thì trả về, báo "Buổi tập đã bắt đầu" và không gọi API', async () => {
    jest.useRealTimers();
    giaDongHo(true);
    const post = gaLap([buoi('2026-12-19')]);
    const vung = await moLuoi();
    await fireEvent(await nhanBuoi(), 'longPress');
    await keoDen(vung, diem(6, 19));

    // Sang 19/12 17:40 giờ Việt Nam; đồng hồ màn hình nhích mỗi 30 giây.
    jest.setSystemTime(new Date('2026-12-19T10:40:00Z'));
    await act(async () => {
      jest.advanceTimersByTime(30_000);
    });
    await tha(vung);

    expect(post).not.toHaveBeenCalled();
    expect(await screen.findByText('Buổi tập đã bắt đầu')).toBeTruthy();
    expect(Haptics.notificationAsync).toHaveBeenCalledWith('error');
  });

  test('API từ chối thì báo đúng thông báo và không có toast Đã dời', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    gaLap([buoi('2026-12-19')], () => {
      throw new ApiError('Ngày này đã có buổi tập của lộ trình.', 422, 'SCHEDULE_DAY_TAKEN');
    });
    const vung = await moLuoi();
    await fireEvent(await nhanBuoi(), 'longPress');
    await keoDen(vung, diem(6, 19));

    await tha(vung);

    await waitFor(() =>
      expect(alert).toHaveBeenLastCalledWith('Không dời được buổi tập', 'Ngày này đã có buổi tập của lộ trình.'),
    );
    expect(screen.queryByText(/^Đã dời /)).toBeNull();
  });

  test('nhấn giữ rồi nhả mà không kéo thì bỏ trạng thái kéo', async () => {
    const post = gaLap([buoi('2026-12-19')]);
    await moLuoi();
    const o = await nhanBuoi();
    await fireEvent(o, 'longPress');
    expect(screen.getByLabelText('Đích kéo')).toBeTruthy();

    await fireEvent(o, 'pressOut');

    expect(screen.queryByLabelText('Đích kéo')).toBeNull();
    expect(post).not.toHaveBeenCalled();
  });

  test('kéo ngay sau khi nhấn giữ, sự kiện nhả tới trước lần vẽ: không kẹt ở chế độ kéo', async () => {
    const post = gaLap([buoi('2026-12-19')]);
    const vung = await moLuoi();
    const o = await nhanBuoi();

    // Hệ điều hành cướp cử chỉ để cuộn: nhấn giữ và nhả đến liền nhau, màn chưa kịp vẽ lại ở giữa.
    await act(async () => {
      void fireEvent(o, 'longPress');
      void fireEvent(o, 'pressOut');
    });
    expect(screen.queryByLabelText('Đích kéo')).toBeNull();

    await keoDen(vung, diem(6, 14));
    await tha(vung);
    expect(post).not.toHaveBeenCalled();
  });

  test('mất sự kiện nhả thì lần chạm sau bỏ lần kéo cũ, cuộn không dời nhầm buổi', async () => {
    const post = gaLap([buoi('2026-12-19')]);
    const vung = await moLuoi();
    await fireEvent(await nhanBuoi(), 'longPress');
    expect(screen.getByLabelText('Đích kéo')).toBeTruthy();

    const luoi = screen.getByTestId('luoi-tuan');
    await act(async () => {
      luoi.props.onStartShouldSetResponderCapture({ nativeEvent: { pageX: 200, pageY: 300, touches: [{}] } });
    });
    expect(screen.queryByLabelText('Đích kéo')).toBeNull();

    await keoDen(vung, diem(6, 14));
    await tha(vung);
    expect(post).not.toHaveBeenCalled();
  });

  test('kéo sát mép dưới thì lưới tự cuộn xuống, ô đích đi theo dù tay đứng yên, rời mép thì dừng', async () => {
    jest.useRealTimers();
    giaDongHo(true);
    gaLap([buoi('2026-12-19')]);
    const cuon = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => {});
    // Vùng cuộn cao 400: nội dung 19 hàng × 56 = 1064 nên cuộn được tối đa 664.
    const vung = await moLuoi(400);
    await fireEvent(await nhanBuoi(), 'longPress');
    cuon.mockClear();

    await keoDen(vung, { pageX: 200, pageY: 390 });
    await act(async () => {
      jest.advanceTimersByTime(100);
    });
    expect(cuon).toHaveBeenCalled();
    const y = (cuon.mock.calls.at(-1)![0] as { y: number }).y;
    expect(y).toBeGreaterThan(0);
    // Ô dưới ngón tay (pageY 390) đã đổi sang hàng giờ khác vì lưới đã cuộn.
    const gio = Math.floor((390 + y) / 56) + 5;
    expect(screen.getByLabelText(new RegExp(`^Ô 16/12/2026 ${String(gio).padStart(2, '0')}:00$`)).props.accessibilityHint).toBe(
      'Ô đích không hợp lệ',
    );

    await keoDen(vung, { pageX: 200, pageY: 200 });
    cuon.mockClear();
    await act(async () => {
      jest.advanceTimersByTime(100);
    });
    expect(cuon).not.toHaveBeenCalled();
  });
});

test('lia nhanh rồi nhả: tính theo chỗ nhả tay, không theo lần di chuyển trước đó', async () => {
  const post = gaLap([buoi('2026-12-19')]);
  const vung = await moLuoi();
  await fireEvent(await nhanBuoi(), 'longPress');
  await keoDen(vung, diem(6, 18));
  await fireEvent(vung, 'responderRelease', { nativeEvent: diem(6, 20) });
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith(
      expect.stringContaining('/doi'),
      expect.objectContaining({ ngay: '2026-12-20', gio: '20:00' }),
    ),
  );
});
