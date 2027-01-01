import { act, configure, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';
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
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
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
    bai_tap: [],
    hoc_vien: hocVien.map(([id, ten]) => nguoi(id, ten)),
    ...phan,
  };
}

const NGAY_18 = [
  buoi('2026-12-18', '17:00', '17:30', [['a', 'Nguyễn Mai Anh']], { ten_buoi: 'Full Body' }),
  buoi('2026-12-18', '18:00', '18:30', [['b', 'Đàm Dung']], { ten_buoi: 'Lower Body' }),
  buoi('2026-12-18', '19:00', '20:00', [['c', 'Lê Minh Quân']], { ten_buoi: 'Upper A' }),
  buoi('2026-12-18', '20:00', '21:00', [['d', 'Ngọc Hà']], { ten_buoi: 'Cardio & Core' }),
];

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

const dongCuaGio = (gio: string) => screen.getByLabelText(new RegExp(`^Buổi ${gio}`));

describe('PT xem lịch tháng', () => {
  test('mở màn thì chọn hôm nay: tải đúng khung lưới tháng, đếm buổi và học viên, xếp theo giờ với trạng thái theo đồng hồ', async () => {
    const lay = gaLapLichTap([
      ...NGAY_18,
      // Lộ trình đã xong ở quá khứ vẫn hiện.
      buoi('2026-12-02', '17:00', '18:00', [['a', 'Nguyễn Mai Anh']], { trang_thai_lo_trinh: 'hoan_thanh' }),
    ]);

    await ve(<LichTapScreen />);

    expect(await screen.findByText('Hôm nay, 18/12')).toBeTruthy();
    expect(screen.getByText('Tháng 12, 2026')).toBeTruthy();
    expect(screen.getByText('4 buổi tập · 4 học viên')).toBeTruthy();
    expect(lay).toHaveBeenCalledWith('/lo-trinh/lich-tap', {
      params: { tu: '2026-11-30', den: '2027-01-03' },
    });
    // Đúng thứ tự giờ; 18:15 thì 17:00 đã qua, 18:00 đang diễn ra, sau đó sắp tới.
    expect(within(dongCuaGio('17:00 – 17:30')).getByText('Nguyễn Mai Anh')).toBeTruthy();
    expect(within(dongCuaGio('17:00 – 17:30')).getByText('Full Body')).toBeTruthy();
    expect(within(dongCuaGio('17:00 – 17:30')).getByText('Đã qua')).toBeTruthy();
    expect(within(dongCuaGio('18:00 – 18:30')).getByText('Đang diễn ra')).toBeTruthy();
    expect(within(dongCuaGio('19:00 – 20:00')).getByText('Sắp tới')).toBeTruthy();
    expect(within(dongCuaGio('20:00 – 21:00')).getByText('Cardio & Core')).toBeTruthy();
    const gio = screen.getAllByLabelText(/^Buổi \d\d:\d\d/).map((e) => e.props.accessibilityLabel);
    expect(gio.map((g: string) => g.slice(5, 10))).toEqual(['17:00', '18:00', '19:00', '20:00']);
  });

  test('buổi hôm nay của lộ trình vừa đóng thì ghi "Đã đóng", không ghi đang diễn ra hay sắp tới', async () => {
    gaLapLichTap([
      buoi('2026-12-18', '17:00', '17:30', [['a', 'An']], { trang_thai_lo_trinh: 'that_bai' }),
      buoi('2026-12-18', '18:00', '19:00', [['b', 'Bình']], { trang_thai_lo_trinh: 'that_bai' }),
      buoi('2026-12-18', '20:00', '21:00', [['c', 'Chi']], { trang_thai_lo_trinh: 'hoan_thanh' }),
    ]);
    await ve(<LichTapScreen />);
    await screen.findByText('3 buổi tập · 3 học viên');

    expect(within(dongCuaGio('17:00 – 17:30')).getByText('Đã qua')).toBeTruthy();
    expect(within(dongCuaGio('18:00 – 19:00')).getByText('Đã đóng')).toBeTruthy();
    expect(within(dongCuaGio('20:00 – 21:00')).getByText('Đã đóng')).toBeTruthy();
    expect(screen.queryByText('Đang diễn ra')).toBeNull();
    expect(screen.queryByText('Sắp tới')).toBeNull();
  });

  test('chạm ngày trống thì xóa danh sách của ngày cũ, hiện 0 buổi; quay lại thì có lại', async () => {
    gaLapLichTap(NGAY_18);
    await ve(<LichTapScreen />);
    await screen.findByText('4 buổi tập · 4 học viên');

    await fireEvent.press(screen.getByLabelText('Ngày 17/12/2026'));

    expect(screen.getByText('Thứ 5, 17/12')).toBeTruthy();
    expect(screen.getByText('0 buổi tập')).toBeTruthy();
    expect(screen.getByText('Chưa có lịch tập')).toBeTruthy();
    expect(screen.queryByText('Đàm Dung')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Ngày 18/12/2026, 4 buổi'));
    expect(screen.getByText('Đàm Dung')).toBeTruthy();
  });

  test('ngày có một buổi hiện chấm, từ hai buổi hiện số buổi; ngày không có thì không đánh dấu; lộ trình đã xong vẫn hiện', async () => {
    gaLapLichTap([
      ...NGAY_18,
      buoi('2026-12-04', '17:00', '18:00', [['a', 'Nguyễn Mai Anh']], { trang_thai_lo_trinh: 'hoan_thanh' }),
      buoi('2026-12-12', '09:00', '10:00', [['a', 'Nguyễn Mai Anh']]),
      buoi('2026-12-12', '11:00', '12:00', [['b', 'Đàm Dung']]),
    ]);
    await ve(<LichTapScreen />);
    expect(await screen.findByLabelText('Ngày 04/12/2026, 1 buổi')).toBeTruthy();
    expect(screen.getByLabelText('Ngày 12/12/2026, 2 buổi')).toBeTruthy();
    expect(screen.getByLabelText('Ngày 17/12/2026')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Ngày 04/12/2026, 1 buổi'));
    expect(within(dongCuaGio('17:00 – 18:00')).getByText('Nguyễn Mai Anh')).toBeTruthy();
    expect(within(dongCuaGio('17:00 – 18:00')).getByText('Đã qua')).toBeTruthy();
  });

  test('sang tháng khác tải lại đúng khung lưới và giữ số ngày; quay lại thì về đúng ngày cũ', async () => {
    const lay = gaLapLichTap([buoi('2027-01-18', '07:00', '08:00', [['a', 'Nguyễn Mai Anh']])]);
    await ve(<LichTapScreen />);
    await screen.findByText('Hôm nay, 18/12');

    await fireEvent.press(screen.getByLabelText('Tháng sau'));

    expect(await screen.findByText('Tháng 1, 2027')).toBeTruthy();
    expect(await screen.findByText('Thứ 2, 18/01')).toBeTruthy();
    expect(lay).toHaveBeenCalledWith('/lo-trinh/lich-tap', {
      params: { tu: '2026-12-28', den: '2027-01-31' },
    });
    expect(await screen.findByText('1 buổi tập · 1 học viên')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Tháng trước'));
    expect(await screen.findByText('Tháng 12, 2026')).toBeTruthy();
    expect(screen.getByText('Hôm nay, 18/12')).toBeTruthy();
  });

  test('chạm ngày mờ của tháng kề thì mở tháng đó và chọn đúng ngày', async () => {
    gaLapLichTap(NGAY_18);
    await ve(<LichTapScreen />);
    await screen.findByText('Hôm nay, 18/12');

    await fireEvent.press(screen.getByLabelText('Ngày 30/11/2026'));

    expect(await screen.findByText('Tháng 11, 2026')).toBeTruthy();
    expect(screen.getByText('Thứ 2, 30/11')).toBeTruthy();
  });

  test('tải lỗi thì báo lỗi, không báo 0 buổi, và thử lại được', async () => {
    let hong = true;
    gaLapLichTap(NGAY_18, () => {
      if (hong) throw new ApiError('Lỗi máy chủ.', 500);
      return undefined;
    });
    await ve(<LichTapScreen />);

    expect(await screen.findByText('Không tải được lịch.')).toBeTruthy();
    expect(screen.queryByText(/0 buổi tập/)).toBeNull();
    expect(screen.queryByText('Chưa có lịch tập')).toBeNull();

    hong = false;
    await fireEvent.press(screen.getByLabelText('Thử lại'));
    expect(await screen.findByText('4 buổi tập · 4 học viên')).toBeTruthy();
  });

  test('phản hồi muộn của tháng đã rời đi không ghi đè tháng đang xem', async () => {
    let xongThangSau: (() => void) | undefined;
    gaLapLichTap(NGAY_18, (tu) =>
      tu === '2026-12-28'
        ? new Promise((resolve) => {
            xongThangSau = () =>
              resolve({ data: { buoi: [buoi('2027-01-18', '07:00', '08:00', [['x', 'Học Viên Muộn']])] } });
          })
        : undefined,
    );
    await ve(<LichTapScreen />);
    await screen.findByText('Hôm nay, 18/12');

    await fireEvent.press(screen.getByLabelText('Tháng sau'));
    expect(await screen.findByText('Đang tải…')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Tháng trước'));
    expect(await screen.findByText('4 buổi tập · 4 học viên')).toBeTruthy();

    await act(async () => xongThangSau?.());

    expect(screen.getByText('Tháng 12, 2026')).toBeTruthy();
    expect(screen.getByText('4 buổi tập · 4 học viên')).toBeTruthy();
    expect(screen.queryByText('Học Viên Muộn')).toBeNull();
  });

  test('buổi nhóm hiện tên lộ trình và số học viên; một người tập hai ca và người khác vào ca hai thì 2 buổi, 2 học viên', async () => {
    gaLapLichTap([
      buoi('2026-12-18', '17:00', '18:00', [['a', 'Mai Anh']], { ten_buoi: 'Sáng' }),
      buoi('2026-12-18', '19:00', '20:00', [['a', 'Mai Anh'], ['b', 'Đàm Dung']], {
        ten_lo_trinh: 'Nhóm sức mạnh',
        ten_buoi: 'Chiều',
      }),
    ]);
    await ve(<LichTapScreen />);

    expect(await screen.findByText('2 buổi tập · 2 học viên')).toBeTruthy();
    expect(within(dongCuaGio('19:00 – 20:00')).getByText('Nhóm sức mạnh')).toBeTruthy();
    expect(within(dongCuaGio('19:00 – 20:00')).getByText('Chiều · 2 học viên')).toBeTruthy();
  });

  test('buổi của lộ trình tự tạo không tính chính mình là học viên', async () => {
    const cuaToi = buoi('2026-12-18', '06:00', '07:00', [['pt', 'Trần Đức Anh']]);
    gaLapLichTap([
      cuaToi,
      buoi('2026-12-18', '19:00', '20:00', [['a', 'Mai Anh']]),
      { ...cuaToi, ngay: '2026-12-19' },
    ]);
    await ve(<LichTapScreen />);
    expect(await screen.findByText('2 buổi tập · 1 học viên')).toBeTruthy();

    // Ngày chỉ có buổi của mình thì bỏ hẳn phần học viên.
    await fireEvent.press(screen.getByLabelText('Ngày 19/12/2026, 1 buổi'));
    expect(await screen.findByText('1 buổi tập')).toBeTruthy();
  });

  test('lộ trình nhóm chỉ còn một thành viên vẫn hiện tên lộ trình, không hiện tên học viên', async () => {
    gaLapLichTap([
      buoi('2026-12-18', '19:00', '20:00', [['a', 'Mai Anh']], {
        loai_lo_trinh: 'nhom',
        ten_lo_trinh: 'Nhóm sức mạnh',
        ten_buoi: 'Chiều',
      }),
    ]);
    await ve(<LichTapScreen />);

    expect(await screen.findByText('Nhóm sức mạnh')).toBeTruthy();
    expect(screen.queryByText('Mai Anh')).toBeNull();
    expect(screen.getByText('Chiều · 1 học viên')).toBeTruthy();
  });

  test('chạm một buổi trong danh sách thì mở chi tiết: ngày, giờ kèm thời lượng, trạng thái, bài tập; buổi không có bài thì không có mục Bài tập', async () => {
    gaLapLichTap([
      buoi('2026-12-18', '19:00', '20:00', [['a', 'Nguyễn Mai Anh']], {
        thoi_luong_phut: 60,
        bai_tap: [
          { ten: 'Đẩy ngực', so_set: 4, so_lan: '8-10 rep' },
          { ten: 'Plank', so_set: 3, so_lan: null },
        ],
      }),
      buoi('2026-12-18', '20:00', '21:00', [['b', 'Lê Bình']]),
    ]);
    await ve(<LichTapScreen />);
    await screen.findByText('2 buổi tập · 2 học viên');

    await fireEvent.press(dongCuaGio('19:00 – 20:00'));

    const bang = within(screen.getByLabelText('Chi tiết buổi tập'));
    expect(bang.getByText('Nguyễn Mai Anh')).toBeTruthy();
    expect(bang.getByText('Sắp tới')).toBeTruthy();
    expect(bang.getByText('Thứ 6, 18/12/2026')).toBeTruthy();
    expect(bang.getByText('19:00 – 20:00 · 60 phút')).toBeTruthy();
    expect(bang.getByText('Bài tập (2)')).toBeTruthy();
    expect(bang.getByText('1. Đẩy ngực')).toBeTruthy();
    expect(bang.getByText('4 set × 8-10 rep')).toBeTruthy();
    expect(bang.getByText('3 set')).toBeTruthy();

    await fireEvent.press(bang.getAllByLabelText('Đóng')[0]!);
    await fireEvent.press(dongCuaGio('20:00 – 21:00'));
    expect(within(screen.getByLabelText('Chi tiết buổi tập')).queryByText(/^Bài tập/)).toBeNull();
  });

  test('nút quay lại về màn trước', async () => {
    gaLapLichTap(NGAY_18);
    await ve(<LichTapScreen />);
    await screen.findByText('Hôm nay, 18/12');

    await fireEvent.press(screen.getByLabelText('Quay lại'));

    expect(mockBack).toHaveBeenCalled();
  });
});
