import { fireEvent, screen } from '@testing-library/react-native';
import { ApiError } from '@/core/api/api-error';
import { getMobClient } from '@/core/api/mobile-client';
import type { CheckInChoDuyetDto } from '@/features/lo-trinh/api/lo-trinh-api';
import { datLaiDanhGiaCheckIn } from '@/features/lo-trinh/data/danh-gia-check-in-store';
import { ChiTietLoTrinhHocVienScreen } from '@/features/lo-trinh/screens/chi-tiet-lo-trinh-hoc-vien-screen';
import { DanhGiaCheckInScreen } from '@/features/lo-trinh/screens/danh-gia-check-in-screen';
import { DuyetNhanhScreen } from '@/features/lo-trinh/screens/duyet-nhanh-screen';
import { checkInGia, choTai, KE_HOACH, veMan } from '../test-helpers/gia-lap-check-in';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), canGoBack: () => true }),
}));

beforeEach(() => {
  jest.useFakeTimers();
  datLaiDanhGiaCheckIn();
  mockPush.mockClear();
});
afterEach(() => jest.useRealTimers());

const muc = (id: string, tieuDe: string): CheckInChoDuyetDto => ({
  id,
  lo_trinh_id: 'lt',
  ten_lo_trinh: 'Tăng cơ 8 tuần',
  hoc_vien: { tai_khoan_id: 'hv', ten_hien_thi: 'Minh Quân', anh_dai_dien_url: null },
  loai: 'bua_an',
  tieu_de: tieuDe,
  ngay: '2026-12-01',
  gui_luc: new Date().toISOString(),
  ket_qua: 'da_an',
  phien_ban: 1,
  ghi_chu: null,
  anh: [],
});

const CHI_TIET = {
  id: 'lt',
  ten_lo_trinh: 'Tăng cơ 8 tuần',
  loai_lo_trinh: 'don',
  trang_thai: 'dang_hoat_dong',
  tu_tao: false,
  ngay_bat_dau: '2026-11-02',
  ngay_ket_thuc: '2026-12-27',
  so_tuan: 8,
  tuan_hien_tai: 5,
  tien_do: 50,
  muc_tieu: null,
  mo_ta: null,
  loi_nhan: null,
  ly_do_dong: null,
  pt: { tai_khoan_id: 'pt', ten_hien_thi: 'PT Đức Anh', anh_dai_dien_url: null },
  thanh_vien: [{ ...muc('', '').hoc_vien, trang_thai: 'tham_gia' }],
};

/** HTTP giả của PT-03 với hàng chờ chia trang; `hang` đổi được giữa test để giả việc đánh giá xong. */
function gaLap(hang: { trang: CheckInChoDuyetDto[][] }, loiHang = false) {
  return jest.spyOn(getMobClient(), 'get').mockImplementation(async (url, cauHinh) => {
    if (url === '/lo-trinh/lt') return { data: CHI_TIET };
    if (url === '/lo-trinh/lt/ke-hoach') return { data: KE_HOACH };
    if (url === '/lo-trinh/lt/nhiem-vu') return { data: { cac_ngay: [] } };
    if (url === '/check-in/ci') return { data: checkInGia({ duoc_danh_gia: true }) };
    if (url === '/check-in/cho-duyet' && !loiHang) {
      const page = (cauHinh?.params as { page: number }).page;
      const total = hang.trang.flat().length;
      return {
        data: {
          data: hang.trang[page - 1] ?? [],
          meta: { page, page_size: 20, total, total_page: hang.trang.length },
        },
      };
    }
    throw new ApiError('Dịch vụ đang bận.', 503);
  });
}

const moPt03 = () => veMan(<ChiTietLoTrinhHocVienScreen id="lt" />);

describe('PT-03 hàng chờ duyệt thật', () => {
  test('đếm theo tổng của server, tải thêm được, bấm Xem mở PT-04', async () => {
    const get = gaLap({ trang: [[muc('c1', 'Bữa sáng')], [muc('c2', 'Bữa trưa')]] });
    await moPt03();
    expect(get).toHaveBeenCalledWith('/check-in/cho-duyet', {
      params: { lo_trinh_id: 'lt', page: 1, page_size: 20 },
    });
    expect(screen.getByText('Check-in chờ duyệt (2)')).toBeTruthy();
    expect(screen.queryByLabelText('Xem Bữa trưa của Minh Quân')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Xem thêm check-in chờ duyệt'));
    await choTai();
    expect(screen.getByLabelText('Xem Bữa trưa của Minh Quân')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Xem Bữa sáng của Minh Quân'));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/danh-gia-check-in',
      params: { loTrinhId: 'lt', checkInId: 'c1' },
    });
  });

  test('tab Check-in đếm theo tổng của server và không bịa số cho mục chưa có dữ liệu', async () => {
    gaLap({ trang: [[muc('c1', 'Bữa sáng')], [muc('c2', 'Bữa trưa')]] });
    await moPt03();
    await fireEvent.press(screen.getByRole('tab', { name: 'Check-in' }));
    expect(screen.getByText('Chờ duyệt (2)')).toBeTruthy();
    expect(screen.getByText('Đã duyệt')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Lọc Cần bổ sung' }));
    expect(screen.getByText('Chưa thấy trong phần đã tải. Bấm "Xem thêm".')).toBeTruthy();
  });

  test('tải hàng chờ lỗi thì báo và thử lại được, phần còn lại vẫn hiện', async () => {
    gaLap({ trang: [] }, true);
    await moPt03();
    await choTai();
    expect(screen.getByText('Công việc hôm nay')).toBeTruthy();
    expect(screen.getByText('Không tải được check-in chờ duyệt.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('tab', { name: 'Check-in' }));
    expect(screen.queryByText('Không có check-in nào ở mục này.')).toBeNull();
    await fireEvent.press(screen.getByRole('tab', { name: 'Hôm nay' }));

    gaLap({ trang: [[muc('c1', 'Bữa sáng')]] });
    await fireEvent.press(screen.getByLabelText('Thử tải lại check-in chờ duyệt'));
    await choTai();
    expect(screen.getByText('Check-in chờ duyệt (1)')).toBeTruthy();
  });

  test('đánh giá xong ở PT-04 thì PT-03 báo đã gửi', async () => {
    gaLap({ trang: [[muc('ci', 'Bữa tối')]] });
    jest.spyOn(getMobClient(), 'post').mockResolvedValue({ data: { id: 'ci', trang_thai: 'dat' } });
    await veMan(
      <>
        <ChiTietLoTrinhHocVienScreen id="lt" />
        <DanhGiaCheckInScreen checkInId="ci" />
      </>,
    );
    await fireEvent.press(screen.getByLabelText('Duyệt'));
    await choTai();
    expect(screen.getByText('Đã gửi đánh giá cho học viên')).toBeTruthy();
  });

  test.each([
    ['duyệt ở PT-05', <DuyetNhanhScreen key="a" />, 'Duyệt Bữa tối của Minh Quân'],
    ['PT-04 mở từ PT-05', <DanhGiaCheckInScreen key="b" checkInId="ci" tuDuyetNhanh />, 'Duyệt'],
  ])('%s thì PT-03 không có banner', async (_, man, nut) => {
    gaLap({ trang: [[muc('ci', 'Bữa tối')]] });
    const post = jest
      .spyOn(getMobClient(), 'post')
      .mockResolvedValue({ data: { id: 'ci', trang_thai: 'dat' } });
    await veMan(
      <>
        <ChiTietLoTrinhHocVienScreen id="lt" />
        {man}
      </>,
    );
    await fireEvent.press(screen.getByLabelText(nut));
    await choTai();
    expect(post).toHaveBeenCalled();
    expect(screen.queryByText('Đã gửi đánh giá cho học viên')).toBeNull();
  });

  test('đánh giá check-in của lộ trình khác thì PT-03 này không có banner', async () => {
    gaLap({ trang: [] });
    const get = jest.mocked(getMobClient().get);
    const goc = get.getMockImplementation()!;
    get.mockImplementation(async (url, cauHinh) =>
      url === '/check-in/ci'
        ? { data: checkInGia({ duoc_danh_gia: true, lo_trinh_id: 'khac' }) }
        : goc(url, cauHinh),
    );
    const post = jest
      .spyOn(getMobClient(), 'post')
      .mockResolvedValue({ data: { id: 'ci', trang_thai: 'dat' } });
    await veMan(
      <>
        <ChiTietLoTrinhHocVienScreen id="lt" />
        <DanhGiaCheckInScreen checkInId="ci" />
      </>,
    );
    await fireEvent.press(screen.getByLabelText('Duyệt'));
    await choTai();
    expect(post).toHaveBeenCalled();
    expect(screen.queryByText('Đã gửi đánh giá cho học viên')).toBeNull();
  });
});
