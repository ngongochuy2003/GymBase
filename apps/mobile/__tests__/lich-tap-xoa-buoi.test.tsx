import { configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';
import { Alert } from 'react-native';
import { ApiError } from '@/core/api/api-error';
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
  bai_tap: [],
  hoc_vien: [{ tai_khoan_id: 'a', ten_hien_thi: 'Nguyễn Mai Anh', anh_dai_dien_url: null }],
  ...phan,
});

/** Lịch giả: GET trả danh sách hiện có, DELETE bỏ buổi tương ứng (hoặc ném lỗi). */
function gaLap(tatCa: BuoiLichTapDto[], loiXoa?: ApiError) {
  const con = [...tatCa];
  const lay = jest.spyOn(getMobClient(), 'get').mockImplementation(async (_url, config) => {
    const { tu, den } = config?.params as { tu: string; den: string };
    return { data: { buoi: con.filter((b) => b.ngay >= tu && b.ngay <= den) } };
  });
  const xoa = jest.spyOn(getMobClient(), 'delete').mockImplementation(async (url) => {
    if (loiXoa) throw loiXoa;
    const i = con.findIndex((b) => url.endsWith(`/${b.dong_id}`));
    con.splice(i, 1);
    return { data: undefined };
  });
  return { lay, xoa };
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-18T11:15:00Z'), doNotFake: [...KHONG_GIA] });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

async function moChiTiet() {
  await render(<AppProviders><LichTapScreen /></AppProviders>);
  await fireEvent.press(screen.getByRole('tab', { name: 'Tuần' }));
  // Buổi 17:30–18:30 giao hai hàng giờ nên hiện ở cả hai; chạm ô nào cũng mở cùng bảng chi tiết.
  await fireEvent.press((await screen.findAllByLabelText(/^Buổi 17:30/))[0]!);
  return screen.getByLabelText('Chi tiết buổi tập');
}

/** Bấm nút Xóa của hộp thoại xác nhận vừa hiện. */
const xacNhan = (alert: jest.SpyInstance) => {
  const [tieuDe, noiDung, nut] = alert.mock.calls.at(-1) as [string, string, { text: string; onPress?: () => void }[]];
  return { tieuDe, noiDung, bam: () => nut.find((n) => n.text === 'Xóa')!.onPress!() };
};

describe('PT xóa buổi tập từ lịch', () => {
  test('buổi từ ngày mai có nút Xóa, hộp thoại nêu tên, ngày, giờ; xác nhận thì xóa, đóng bảng và buổi biến mất', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const { xoa } = gaLap([buoi('2026-12-19')]);
    const bang = await moChiTiet();

    await fireEvent.press(within(bang).getByLabelText('Xóa buổi Upper A'));
    const hop = xacNhan(alert);
    expect(hop.noiDung).toContain('Nguyễn Mai Anh');
    expect(hop.noiDung).toContain('Thứ 7, 19/12/2026');
    expect(hop.noiDung).toContain('17:30 – 18:30');
    expect(xoa).not.toHaveBeenCalled();

    hop.bam();
    await waitFor(() =>
      expect(xoa).toHaveBeenCalledWith('/lo-trinh/lt-1/buoi-tap/dong-2026-12-19', { params: { phien_ban: 3 } }),
    );
    await waitFor(() => expect(screen.queryAllByLabelText(/^Buổi 17:30/)).toHaveLength(0));
    expect(screen.queryByLabelText('Chi tiết buổi tập')).toBeNull();
    expect(await screen.findByText('Đã xóa buổi Upper A ngày Thứ 7, 19/12')).toBeTruthy();
  });

  test.each([
    ['hôm nay', buoi('2026-12-18')],
    ['quá khứ', buoi('2026-12-16')],
    ['lộ trình đã đóng', buoi('2026-12-19', { trang_thai_lo_trinh: 'hoan_thanh' })],
  ])('buổi của %s không có nút Xóa', async (_ten, b) => {
    gaLap([b]);
    const bang = await moChiTiet();

    expect(within(bang).queryByLabelText('Xóa buổi Upper A')).toBeNull();
  });

  test('server báo 409 thì báo Lịch vừa được sửa ở nơi khác và tải lại lịch', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const { lay } = gaLap([buoi('2026-12-19')], new ApiError('Lịch vừa được sửa ở nơi khác.', 409, 'CONFLICT'));
    const bang = await moChiTiet();
    await fireEvent.press(within(bang).getByLabelText('Xóa buổi Upper A'));
    const soLanTai = lay.mock.calls.length;

    xacNhan(alert).bam();

    await waitFor(() => expect(alert.mock.calls.at(-1)![0]).toBe('Lịch vừa được sửa ở nơi khác'));
    await waitFor(() => expect(lay.mock.calls.length).toBeGreaterThan(soLanTai));
  });
});
