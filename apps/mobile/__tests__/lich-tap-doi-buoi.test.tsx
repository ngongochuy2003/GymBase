import { configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';
import { Alert } from 'react-native';
import { ApiError } from '@/core/api/api-error';
import { nhanNgayCoThu } from '@/features/lo-trinh/utils/ngay';
import { getMobClient } from '@/core/api/mobile-client';
import type { BuoiLichTapDto } from '@/features/lo-trinh/api/lo-trinh-api';
import { LichTapScreen } from '@/features/lo-trinh/screens/lich-tap-screen';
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
jest.mock('@/shared/components/main-tab-bar', () => ({ MainTabBar: () => null }));

const KHONG_GIA = [
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick',
  'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback',
  'performance', 'hrtime',
] as const;

configure({ asyncUtilTimeout: 5000 });
jest.setTimeout(20_000);

// Hôm nay: thứ Sáu 18/12/2026 giờ Việt Nam.
const buoi = (ngay: string, phan: Partial<BuoiLichTapDto> = {}): BuoiLichTapDto => ({
  ngay,
  lo_trinh_id: 'lt-1',
  dong_id: `dong-${ngay}`,
  ten_lo_trinh: 'Lộ trình 1',
  loai_lo_trinh: 'don',
  trang_thai_lo_trinh: 'dang_hoat_dong',
  ten_buoi: 'Upper A',
  nhom_co: null,
  gio_bat_dau: '17:30',
  gio_ket_thuc: '18:30',
  thoi_luong_phut: 60,
  phien_ban: 3,
  bai_tap: [{ ten: "Đẩy ngực", so_set: 4, so_lan: "8-10 rep" }, { ten: "Chống đẩy", so_set: 3, so_lan: null }],
  hoc_vien: [{ tai_khoan_id: 'a', ten_hien_thi: 'Nguyễn Mai Anh', anh_dai_dien_url: null }],
  ...phan,
});

function gaLap(tatCa: BuoiLichTapDto[], ketQuaDoi: () => unknown = () => ({ data: { dong_id: 'dong-moi', phien_ban: 4 } })) {
  jest.spyOn(getMobClient(), 'get').mockImplementation(async (_url, config) => {
    const { tu, den } = config?.params as { tu: string; den: string };
    return { data: { buoi: tatCa.filter((b) => b.ngay >= tu && b.ngay <= den) } };
  });
  return jest.spyOn(getMobClient(), 'post').mockImplementation(async () => ketQuaDoi() as never);
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-18T11:15:00Z'), doNotFake: [...KHONG_GIA] });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

async function moBangDoi(phan: Partial<BuoiLichTapDto> = {}) {
  await render(<AppProviders><LichTapScreen /></AppProviders>);
  await fireEvent.press(screen.getByRole('tab', { name: 'Tuần' }));
  // Buổi 17:30–18:30 giao hai hàng giờ nên hiện ở cả hai; chạm ô nào cũng mở cùng bảng chi tiết.
  await fireEvent.press((await screen.findAllByLabelText(/^Buổi 17:30/))[0]!);
  await fireEvent.press(within(screen.getByLabelText('Chi tiết buổi tập')).getByLabelText(`Dời buổi ${phan.ten_buoi ?? 'Upper A'}`));
  return screen.getByLabelText('Dời buổi tập');
}

const chonNgay = async (bang: ReturnType<typeof within>, ngay: string) => {
  await fireEvent.press(bang.getByLabelText('Ngày mới'));
  await fireEvent.press(await screen.findByLabelText(`Chọn ${nhanNgayCoThu(ngay)}`));
};
const chonGio = async (bang: ReturnType<typeof within>, gioHienTai: string, soGio: number) => {
  await fireEvent.press(bang.getByLabelText(`Giờ mới, ${gioHienTai}`));
  for (let i = 0; i < soGio; i += 1) await fireEvent.press(await screen.findByLabelText('Tăng giờ'));
  await fireEvent.press(screen.getByLabelText('Xong'));
};

describe('PT dời buổi tập từ lịch', () => {
  test('chọn ngày giờ mới thì gọi API, hiện toast Đã dời; Hoàn tác dời ngược về chỗ cũ', async () => {
    const post = gaLap([buoi('2026-12-19')]);
    const bang = within(await moBangDoi());

    await chonNgay(bang, '2026-12-20');
    await chonGio(bang, '17:30', 2);
    await fireEvent.press(bang.getByLabelText('Dời buổi'));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/lo-trinh/lt-1/buoi-tap/dong-2026-12-19/doi', {
        ngay: '2026-12-20',
        gio: '19:30',
        phien_ban: 3,
      }),
    );
    expect(await screen.findByText(/^Đã dời /)).toBeTruthy();
    expect(screen.queryByLabelText('Dời buổi tập')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Hoàn tác'));

    await waitFor(() =>
      expect(post).toHaveBeenLastCalledWith('/lo-trinh/lt-1/buoi-tap/dong-moi/doi', {
        ngay: '2026-12-19',
        gio: '17:30',
        phien_ban: 4,
        hoan_tac: true,
      }),
    );
    expect(await screen.findByText('Đã hoàn tác')).toBeTruthy();
    expect(screen.queryByLabelText('Hoàn tác')).toBeNull();
  });

  test('chỉ đổi thời lượng cũng lưu được; Hoàn tác trả về thời lượng cũ', async () => {
    const post = gaLap([buoi('2026-12-19')]);
    const bang = within(await moBangDoi());

    await fireEvent.changeText(bang.getByLabelText('Thời lượng buổi tập (phút)'), '90');
    expect(bang.getByText('đến 19:00')).toBeTruthy();
    await fireEvent.press(bang.getByLabelText('Dời buổi'));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/lo-trinh/lt-1/buoi-tap/dong-2026-12-19/doi', {
        ngay: '2026-12-19',
        gio: '17:30',
        phien_ban: 3,
        thoi_luong_phut: 90,
      }),
    );
    expect(await screen.findByText(/^Đã đổi thời lượng .* thành 90 phút$/)).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Hoàn tác'));

    await waitFor(() =>
      expect(post).toHaveBeenLastCalledWith('/lo-trinh/lt-1/buoi-tap/dong-moi/doi', {
        ngay: '2026-12-19',
        gio: '17:30',
        phien_ban: 4,
        thoi_luong_phut: 60,
        hoan_tac: true,
      }),
    );
  });

  test('thời lượng để trống thì báo lỗi và không lưu được', async () => {
    gaLap([buoi('2026-12-19')]);
    const bang = within(await moBangDoi());

    await fireEvent.changeText(bang.getByLabelText('Thời lượng buổi tập (phút)'), '');

    expect(bang.getByText('Thời lượng buổi tập từ 1 đến 600 phút.')).toBeTruthy();
    expect(bang.getByLabelText('Dời buổi').props.accessibilityState.disabled).toBe(true);
  });

  test('chưa đổi gì thì chưa dời được; giờ làm buổi vượt 24:00 thì báo lỗi và không dời được', async () => {
    const post = gaLap([buoi('2026-12-19')]);
    const bang = within(await moBangDoi());
    expect(bang.getByLabelText('Dời buổi').props.accessibilityState.disabled).toBe(true);

    await chonGio(bang, '17:30', 6);

    expect(bang.getByText('Buổi tập phải kết thúc trước 24:00.')).toBeTruthy();
    expect(bang.getByLabelText('Dời buổi').props.accessibilityState.disabled).toBe(true);
    expect(post).not.toHaveBeenCalled();
  });

  test('server từ chối thì báo lý do; 409 thì báo Lịch vừa được sửa ở nơi khác', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    let loi = new ApiError('Ngày này đã có buổi tập của lộ trình.', 422, 'SCHEDULE_DAY_TAKEN');
    gaLap([buoi('2026-12-19')], () => {
      throw loi;
    });
    const bang = within(await moBangDoi());
    await chonNgay(bang, '2026-12-20');

    await fireEvent.press(bang.getByLabelText('Dời buổi'));
    await waitFor(() =>
      expect(alert).toHaveBeenLastCalledWith('Không dời được buổi tập', 'Ngày này đã có buổi tập của lộ trình.'),
    );
    expect(screen.queryByText(/^Đã dời /)).toBeNull();

    loi = new ApiError('Lịch vừa được sửa ở nơi khác.', 409, 'CONFLICT');
    await fireEvent.press(bang.getByLabelText('Dời buổi'));
    await waitFor(() => expect(alert.mock.calls.at(-1)![0]).toBe('Lịch vừa được sửa ở nơi khác'));
  });

  test.each([
    ['hôm nay', buoi('2026-12-18')],
    ['lộ trình đã đóng', buoi('2026-12-19', { trang_thai_lo_trinh: 'hoan_thanh' })],
  ])('buổi của %s không có nút Dời', async (_ten, b) => {
    gaLap([b]);
    await render(<AppProviders><LichTapScreen /></AppProviders>);
    await fireEvent.press(screen.getByRole('tab', { name: 'Tuần' }));
    await fireEvent.press((await screen.findAllByLabelText(/^Buổi 17:30/))[0]!);

    expect(within(screen.getByLabelText('Chi tiết buổi tập')).queryByLabelText('Dời buổi Upper A')).toBeNull();
  });
});
