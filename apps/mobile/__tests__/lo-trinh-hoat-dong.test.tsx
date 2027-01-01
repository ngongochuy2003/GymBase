import { screen } from '@testing-library/react-native';
import { thanhHoatDong, type TrangHoatDongDto } from '@/features/lo-trinh/api/lo-trinh-api';
import { ChiTietLoTrinhHocVienScreen } from '@/features/lo-trinh/screens/chi-tiet-lo-trinh-hoc-vien-screen';
import { homNayVietNam } from '@/features/lo-trinh/utils/ngay';
import { gaLapChiTietLoTrinh } from '../test-helpers/gia-lap-chi-tiet-lo-trinh';
import { choTai, veMan } from '../test-helpers/gia-lap-check-in';

jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), canGoBack: () => true }),
}));
// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const trang = (data: TrangHoatDongDto['data']): TrangHoatDongDto => ({
  data,
  meta: { page: 1, page_size: 10, total: data.length, total_page: 1 },
});

describe('thanhHoatDong', () => {
  test('đổi dòng API thành dòng hiển thị: người, nội dung, giờ Việt Nam; việc hệ thống có tên "Hệ thống"', () => {
    const homNay = homNayVietNam();
    const ket = thanhHoatDong(
      trang([
        {
          id: 'check_in:1',
          loai: 'check_in',
          luc: `${homNay}T03:15:00Z`,
          nguoi: { tai_khoan_id: 'hv', ten_hien_thi: 'Minh', anh_dai_dien_url: 'https://x/a.jpg' },
          noi_dung: 'Minh đã check-in "Bữa sáng".',
        },
        {
          id: 'dong:2',
          loai: 'dong',
          luc: `${homNay}T04:00:00Z`,
          nguoi: null,
          noi_dung: 'Lộ trình đã đóng.',
        },
      ]),
    );

    expect(ket[0]).toEqual({
      id: 'check_in:1',
      nguoi: { id: 'hv', ten: 'Minh', anh: 'https://x/a.jpg' },
      noiDung: 'Minh đã check-in "Bữa sáng".',
      thoiDiem: '10:15',
    });
    expect(ket[1]?.nguoi.ten).toBe('Hệ thống');
  });
});

describe('PT-03 hoạt động gần đây từ API', () => {
  test('hiện các dòng API trả về và không dùng dữ liệu mẫu', async () => {
    const get = gaLapChiTietLoTrinh();
    const goc = get.getMockImplementation()!;
    get.mockImplementation(async (url, cauHinh) => {
      if (url === '/lo-trinh/ql-1/hoat-dong') {
        return {
          data: trang([
            {
              id: 'danh_gia:9',
              loai: 'danh_gia',
              luc: new Date().toISOString(),
              nguoi: { tai_khoan_id: 'pt', ten_hien_thi: 'PT Đức Anh', anh_dai_dien_url: null },
              noi_dung: 'PT Đức Anh đã duyệt check-in "Bữa trưa" của Minh.',
            },
          ]),
        };
      }
      return goc(url, cauHinh);
    });

    await veMan(<ChiTietLoTrinhHocVienScreen id="ql-1" />);
    await choTai();

    expect(get).toHaveBeenCalledWith('/lo-trinh/ql-1/hoat-dong', {
      params: { page: 1, page_size: 10 },
    });
    expect(screen.getByText('Hoạt động gần đây')).toBeTruthy();
    expect(screen.getByText('PT Đức Anh đã duyệt check-in "Bữa trưa" của Minh.')).toBeTruthy();
    expect(screen.queryByText(/PT vừa phản hồi bữa sáng/)).toBeNull();
  });

  test('chưa có hoạt động thì không hiện khối', async () => {
    const get = gaLapChiTietLoTrinh();
    const goc = get.getMockImplementation()!;
    get.mockImplementation(async (url, cauHinh) =>
      url === '/lo-trinh/ql-1/hoat-dong' ? { data: trang([]) } : goc(url, cauHinh),
    );

    await veMan(<ChiTietLoTrinhHocVienScreen id="ql-1" />);
    await choTai();

    expect(screen.queryByText('Hoạt động gần đây')).toBeNull();
  });
});
