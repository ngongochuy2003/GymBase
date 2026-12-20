import { configure, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';
import { ScrollView } from 'react-native';
import { ApiError } from '@/core/api/api-error';
import { getMobClient } from '@/core/api/mobile-client';
import type { BuoiLichTapDto } from '@/features/lo-trinh/api/lo-trinh-api';
import { LichTapScreen } from '@/features/lo-trinh/screens/lich-tap-screen';
import { AppProviders } from '@/providers/app-providers';

// Animation chạy trên luồng UI của native; trong test dùng bản giả.
// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  router: { navigate: jest.fn() },
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: mockBack, canGoBack: () => true }),
}));
jest.mock('@/core/auth/session', () => ({
  SessionProvider: ({ children }: PropsWithChildren) => children,
  useSession: () => ({ status: 'authenticated', user: { id: 'pt', ho_ten: 'Trần Đức Anh' } }),
}));
jest.mock('@/shared/notifications', () => ({
  useThongBaoHeader: () => ({ coChuaDoc: false, moThongBao: jest.fn() }),
}));
jest.mock('@/shared/components/main-tab-bar', () => ({ MainTabBar: () => null }));

// Đồng hồ cố định: 18:15 thứ Sáu 18/12/2026 giờ Việt Nam. Chỉ giả Date, để các hẹn giờ của React Query vẫn chạy thật.
const KHONG_GIA = [
  'setTimeout',
  'clearTimeout',
  'setInterval',
  'clearInterval',
  'setImmediate',
  'clearImmediate',
  'nextTick',
  'queueMicrotask',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'requestIdleCallback',
  'cancelIdleCallback',
  'performance',
  'hrtime',
] as const;

const nguoi = (id: string, ten: string) => ({
  tai_khoan_id: id,
  ten_hien_thi: ten,
  anh_dai_dien_url: null,
});

let demDong = 0;
function buoi(
  ngay: string,
  batDau: string,
  ketThuc: string,
  hocVien: [string, string][],
  phan: Partial<BuoiLichTapDto> = {},
): BuoiLichTapDto {
  demDong += 1;
  return {
    ngay,
    lo_trinh_id: `lt-${demDong}`,
    dong_id: `dong-${demDong}`,
    ten_lo_trinh: `Lộ trình ${demDong}`,
    loai_lo_trinh: hocVien.length > 1 ? 'nhom' : 'don',
    trang_thai_lo_trinh: 'dang_hoat_dong',
    ten_buoi: 'Full Body',
    nhom_co: null,
    gio_bat_dau: batDau,
    gio_ket_thuc: ketThuc,
    thoi_luong_phut: 30,
    phien_ban: 1,
    hoc_vien: hocVien.map(([id, ten]) => nguoi(id, ten)),
    ...phan,
  };
}

/** API giả: trả buổi nằm trong khoảng `tu`–`den` của lần gọi; ghi lại các lần gọi. */
function gaLapLichTap(tatCa: BuoiLichTapDto[], tuyChinh?: (tu: string, den: string) => unknown) {
  return jest.spyOn(getMobClient(), 'get').mockImplementation(async (url, config) => {
    if (url !== '/lo-trinh/lich-tap') throw new ApiError('Không tìm thấy dữ liệu.', 404);
    const { tu, den } = config?.params as { tu: string; den: string };
    const rieng = tuyChinh?.(tu, den);
    if (rieng !== undefined) return rieng as never;
    return { data: { buoi: tatCa.filter((b) => b.ngay >= tu && b.ngay <= den) } };
  });
}

// Máy chạy song song nhiều bộ test thì mặc định 1 giây dễ hụt.
configure({ asyncUtilTimeout: 5000 });

const ve = (con: React.ReactElement) => render(<AppProviders>{con}</AppProviders>);

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-18T11:15:00Z'), doNotFake: [...KHONG_GIA] });
  mockBack.mockClear();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const moTuan = async () => {
  await ve(<LichTapScreen />);
  await fireEvent.press(screen.getByRole('tab', { name: 'Tuần' }));
};

describe('PT xem lịch tuần', () => {
  test('mở tab Tuần: tải đúng 7 ngày T2–CN, lưới 7 cột và 19 hàng giờ từ 05:00 đến 23:00, ca cuối chạm được', async () => {
    const lay = gaLapLichTap([
      buoi('2026-12-20', '23:00', '24:00', [['a', 'Nguyễn Mai Anh']], { ten_buoi: 'Ca khuya' }),
    ]);
    await moTuan();

    expect(await screen.findByText('Tuần 14/12 – 20/12')).toBeTruthy();
    expect(lay).toHaveBeenCalledWith('/lo-trinh/lich-tap', {
      params: { tu: '2026-12-14', den: '2026-12-20' },
    });
    expect(screen.getAllByLabelText(/^Cột ngày /)).toHaveLength(7);
    const gio = screen.getAllByLabelText(/^Hàng giờ /).map((e) => e.props.accessibilityLabel);
    expect(gio).toHaveLength(19);
    expect(gio[0]).toBe('Hàng giờ 05:00');
    expect(gio[18]).toBe('Hàng giờ 23:00');
    expect(screen.getAllByLabelText(/^Ô \d\d\/\d\d\/\d{4} \d\d:00$/)).toHaveLength(7 * 19);

    await fireEvent.press(await screen.findByLabelText(/^Buổi 23:00 – 24:00/));
    expect(within(screen.getByLabelText('Chi tiết buổi tập')).getByText('Ca khuya')).toBeTruthy();
  });

  test.each([
    ['2026-12-18T10:59:00Z', 'Sắp tới'], // 17:59
    ['2026-12-18T11:00:00Z', 'Đang diễn ra'], // 18:00 đúng mốc bắt đầu
    ['2026-12-18T11:29:00Z', 'Đang diễn ra'], // 18:29
    ['2026-12-18T11:30:00Z', 'Đã qua'], // 18:30 đúng mốc kết thúc
  ])('lúc %s buổi 18:00–18:30 ở trạng thái %s', async (luc, nhan) => {
    jest.setSystemTime(new Date(luc));
    gaLapLichTap([buoi('2026-12-18', '18:00', '18:30', [['b', 'Đàm Dung']])]);
    await moTuan();

    expect(await screen.findByLabelText(`Buổi 18:00 – 18:30, Đàm Dung, ${nhan}`)).toBeTruthy();
  });

  test('lộ trình cá nhân hiện tên ngắn học viên, lộ trình nhóm hiện tên lộ trình kèm số người còn lại', async () => {
    gaLapLichTap([
      buoi('2026-12-15', '07:00', '08:00', [['a', 'Nguyễn Mai Anh']]),
      buoi('2026-12-16', '09:00', '10:00', [['a', 'Mai Anh'], ['b', 'Đàm Dung'], ['c', 'Lê Quân']], {
        ten_lo_trinh: 'Nhóm sức mạnh',
      }),
    ]);
    await moTuan();

    const canhan = await screen.findByLabelText(/^Buổi 07:00 – 08:00/);
    expect(within(canhan).getByText('Anh')).toBeTruthy();
    const nhom = screen.getByLabelText(/^Buổi 09:00 – 10:00/);
    expect(within(nhom).getByText('Nhóm sức mạnh +2')).toBeTruthy();
  });

  test('lộ trình nhóm chỉ còn một thành viên thì chỉ hiện tên lộ trình, không có +N', async () => {
    gaLapLichTap([
      buoi('2026-12-16', '09:00', '10:00', [['a', 'Mai Anh']], { loai_lo_trinh: 'nhom', ten_lo_trinh: 'Nhóm sức mạnh' }),
    ]);
    await moTuan();

    const nhom = await screen.findByLabelText(/^Buổi 09:00 – 10:00/);
    expect(within(nhom).getByText('Nhóm sức mạnh')).toBeTruthy();
  });

  test('buổi giao hai hàng giờ thì đánh dấu cả hai hàng, chạm hàng nào cũng mở cùng một buổi với đủ thông tin', async () => {
    gaLapLichTap([
      buoi('2026-12-17', '17:30', '18:30', [['a', 'Nguyễn Mai Anh']], { ten_buoi: 'Upper A', nhom_co: 'Ngực, vai' }),
    ]);
    await moTuan();

    const o = await screen.findAllByLabelText(/^Buổi 17:30 – 18:30/);
    expect(o).toHaveLength(2);
    await fireEvent.press(o[1]!);

    const chiTiet = within(screen.getByLabelText('Chi tiết buổi tập'));
    expect(chiTiet.getByText('Nguyễn Mai Anh')).toBeTruthy();
    expect(chiTiet.getByText('17:30 – 18:30')).toBeTruthy();
    expect(chiTiet.getByText('Upper A')).toBeTruthy();
    expect(chiTiet.getByText('Ngực, vai')).toBeTruthy();
  });

  test('nhiều buổi cùng một hàng giờ: hiện hai buổi sớm nhất rồi +N, chạm +N mở đủ các buổi', async () => {
    gaLapLichTap([
      buoi('2026-12-17', '17:00', '17:30', [['a', 'An']]),
      buoi('2026-12-17', '17:10', '17:40', [['b', 'Bình']]),
      buoi('2026-12-17', '17:20', '17:50', [['c', 'Chi']]),
    ]);
    await moTuan();

    await screen.findByLabelText(/^Buổi 17:00 – 17:30/);
    expect(screen.getByLabelText(/^Buổi 17:10 – 17:40/)).toBeTruthy();
    expect(screen.queryByLabelText(/^Buổi 17:20 – 17:50/)).toBeNull();
    await fireEvent.press(screen.getByLabelText('Còn 1 buổi nữa lúc 17:00 ngày 17/12/2026'));

    const chiTiet = within(screen.getByLabelText('Chi tiết buổi tập'));
    expect(chiTiet.getByText('3 buổi tập')).toBeTruthy();
    expect(chiTiet.getByText('Chi')).toBeTruthy();
    expect(chiTiet.getByText('Bình')).toBeTruthy();
    expect(chiTiet.getByText('An')).toBeTruthy();
  });

  test('mũi tên dịch đúng 7 ngày và tải lại; Hôm nay về tuần hiện tại', async () => {
    const lay = gaLapLichTap([buoi('2026-12-22', '07:00', '08:00', [['a', 'Mai Anh']])]);
    await moTuan();
    await screen.findByText('Tuần 14/12 – 20/12');

    await fireEvent.press(screen.getByLabelText('Tuần sau'));
    expect(await screen.findByText('Tuần 21/12 – 27/12')).toBeTruthy();
    expect(lay).toHaveBeenCalledWith('/lo-trinh/lich-tap', {
      params: { tu: '2026-12-21', den: '2026-12-27' },
    });
    expect(await screen.findByLabelText(/^Buổi 07:00 – 08:00/)).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Tuần trước'));
    await fireEvent.press(screen.getByLabelText('Tuần trước'));
    expect(await screen.findByText('Tuần 07/12 – 13/12')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Hôm nay'));
    expect(await screen.findByText('Tuần 14/12 – 20/12')).toBeTruthy();
  });

  test('mở lưới và bấm Hôm nay thì cuộn tới hàng giờ hiện tại (18:00 là hàng thứ 14, mỗi hàng 56)', async () => {
    const cuon = jest.spyOn(ScrollView.prototype, 'scrollTo');
    gaLapLichTap([]);
    await moTuan();
    await screen.findByText('Tuần 14/12 – 20/12');
    expect(cuon).toHaveBeenLastCalledWith({ y: 13 * 56, animated: false });

    cuon.mockClear();
    await fireEvent.press(screen.getByLabelText('Tuần sau'));
    expect(cuon).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('Hôm nay'));
    expect(cuon).toHaveBeenLastCalledWith({ y: 13 * 56, animated: false });
  });

  test('chuyển Tháng và Tuần giữ ngày đã chọn', async () => {
    gaLapLichTap([]);
    await ve(<LichTapScreen />);
    await screen.findByText('Hôm nay, 18/12');
    await fireEvent.press(screen.getByLabelText('Ngày 16/12/2026'));

    await fireEvent.press(screen.getByRole('tab', { name: 'Tuần' }));
    expect(screen.getByLabelText('Cột ngày 16/12/2026').props.accessibilityState).toMatchObject({ selected: true });
    await fireEvent.press(screen.getByLabelText('Tuần sau'));
    await fireEvent.press(screen.getByLabelText('Cột ngày 23/12/2026'));

    await fireEvent.press(screen.getByRole('tab', { name: 'Tháng' }));
    expect(await screen.findByText('Thứ 4, 23/12')).toBeTruthy();
    expect(screen.getByText('Tháng 12, 2026')).toBeTruthy();
  });

  test('tải lỗi thì báo lỗi và thử lại được, không vẽ lưới rỗng như thể không có lịch', async () => {
    let hong = true;
    gaLapLichTap([buoi('2026-12-15', '07:00', '08:00', [['a', 'Mai Anh']])], () => {
      if (hong) throw new ApiError('Lỗi máy chủ.', 500);
      return undefined;
    });
    await moTuan();

    expect(await screen.findByText('Không tải được lịch.')).toBeTruthy();
    hong = false;
    await fireEvent.press(screen.getByLabelText('Thử lại'));
    expect(await screen.findByLabelText(/^Buổi 07:00 – 08:00/)).toBeTruthy();
  });
});
