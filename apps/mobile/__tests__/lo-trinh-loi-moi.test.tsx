import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ApiError } from '@/core/api/api-error';
import { getMobClient } from '@/core/api/mobile-client';
import { ChiTietLoTrinhScreen } from '@/features/lo-trinh/screens/chi-tiet-lo-trinh-screen';
import { LoTrinhScreen } from '@/features/lo-trinh/screens/lo-trinh-screen';
import { LoiMoiLoTrinhScreen } from '@/features/lo-trinh/screens/loi-moi-lo-trinh-screen';
import { congNgay, homNayVietNam } from '@/features/lo-trinh/utils/ngay';
import { AppProviders } from '@/providers/app-providers';
import type { PropsWithChildren } from 'react';

// Animation chạy trên luồng UI của native; trong test dùng bản giả.
// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
const mockPush = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  router: { navigate: jest.fn() },
  useRouter: () => ({ push: mockPush, back: mockBack, replace: jest.fn() }),
}));
jest.mock('@/core/auth/session', () => ({
  SessionProvider: ({ children }: PropsWithChildren) => children,
  useSession: () => ({ status: 'authenticated', user: { id: 'toi', ho_ten: 'Minh Quân' } }),
}));
jest.mock('@/shared/notifications', () => ({
  useThongBaoHeader: () => ({ coChuaDoc: false, moThongBao: jest.fn() }),
}));
jest.mock('@/shared/components/main-tab-bar', () => ({ MainTabBar: () => null }));

const TEN = 'Săn chắc toàn thân 8 tuần';
const PT = { tai_khoan_id: 'pt', ten_hien_thi: 'Nguyễn Thu Trang', anh_dai_dien_url: null };

function the(id: string, ten: string, phan: Record<string, unknown> = {}) {
  return {
    id,
    ten_lo_trinh: ten,
    loai_lo_trinh: 'don',
    trang_thai: 'dang_hoat_dong',
    tu_tao: false,
    ngay_bat_dau: homNayVietNam(),
    ngay_ket_thuc: congNgay(homNayVietNam(), 55),
    so_tuan: 8,
    tuan_hien_tai: 1,
    tien_do: 0,
    ly_do_dong: null,
    pt: PT,
    ...phan,
  };
}

const buoi = (thu: number, ten: string) => ({
  id: `${thu}-${ten}`,
  thu,
  ten,
  gio: '18:00',
  nhom_co: null,
  thoi_luong_phut: null,
  bai_tap: [],
});

const KE_HOACH = {
  bua_an: [{ id: 'b', ten: 'Bữa sáng', gio: '07:00', mo_ta: 'Phở gà', kcal: 450, anh_url: null }],
  lich_tap: Array.from({ length: 8 }, (_, i) => ({
    tuan: i + 1,
    // Tuần 4 giảm tải.
    buoi: i === 3 ? [buoi(1, 'Upper A')] : [buoi(1, 'Upper A'), buoi(5, 'Upper B')],
  })),
  can_nang_moi_tuan: 3,
  anh_moi_may_tuan: null,
};

function chiTiet(trangThaiCuaToi: string) {
  return {
    ...the('lm', TEN),
    muc_tieu: 'giam_mo',
    mo_ta: 'Ngủ đủ giấc',
    loi_nhan: 'Bạn xem kỹ rồi tham gia nhé.',
    thanh_vien: [
      {
        tai_khoan_id: 'toi',
        ten_hien_thi: 'Minh Quân',
        anh_dai_dien_url: null,
        trang_thai: trangThaiCuaToi,
      },
    ],
  };
}

type CuaToi = { loi_moi: unknown[]; dang_thuc_hien: unknown[]; da_ket_thuc: unknown[] };

function gaLapGet({
  cuaToi = { loi_moi: [], dang_thuc_hien: [], da_ket_thuc: [] } as CuaToi,
  trangThaiCuaToi = 'cho_chap_nhan',
} = {}) {
  return jest.spyOn(getMobClient(), 'get').mockImplementation(async (url) => {
    if (url === '/lo-trinh/cua-toi') return { data: cuaToi };
    if (url === '/lo-trinh/lm') return { data: chiTiet(trangThaiCuaToi) };
    if (url === '/lo-trinh/lm/ke-hoach') return { data: KE_HOACH };
    if (url === '/auth/quyen-han') return { data: { la_pt_da_xac_minh: false } };
    if (url === '/lo-trinh/quan-ly')
      return {
        data: {
          data: [],
          meta: { page: 1, page_size: 20, total: 0, total_page: 0 },
          thong_ke: null,
        },
      };
    if (url === '/danh-muc')
      return {
        data: [{ ma_dinh_danh: 'muc_tieu_tap_luyen', items: [{ ma: 'giam_mo', ten: 'Giảm mỡ' }] }],
      };
    throw new ApiError('Không tìm thấy dữ liệu.', 404);
  });
}

const ve = (con: React.ReactElement) => render(<AppProviders>{con}</AppProviders>);

beforeEach(() => jest.clearAllMocks());
afterEach(() => jest.restoreAllMocks());

describe('HV-01 Lộ trình của tôi', () => {
  test('hiện lời mời, lộ trình đang thực hiện, tự tạo và đã kết thúc từ API', async () => {
    gaLapGet({
      cuaToi: {
        loi_moi: [the('lm', TEN)],
        dang_thuc_hien: [the('tu', 'Tự lập tăng cơ', { tu_tao: true, pt: null })],
        da_ket_thuc: [the('cu', 'Giảm mỡ mùa hè', { trang_thai: 'hoan_thanh' })],
      },
    });
    await ve(<LoTrinhScreen />);

    expect(await screen.findByText(TEN)).toBeTruthy();
    expect(screen.getByText('PT Nguyễn Thu Trang mời bạn')).toBeTruthy();
    expect(screen.getByText('Tự lập tăng cơ')).toBeTruthy();
    expect(screen.getByText('Tự tạo')).toBeTruthy();
    expect(screen.getByText('Tuần 1/8')).toBeTruthy();
    expect(screen.getByText('Đã kết thúc (1)')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: `Xem chi tiết lời mời ${TEN}` }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/loi-moi-lo-trinh', params: { id: 'lm' } });
  });

  test('chưa có lộ trình nào thì báo trống', async () => {
    gaLapGet();
    await ve(<LoTrinhScreen />);

    expect(await screen.findByText('Bắt đầu hành trình của bạn')).toBeTruthy();
  });

  test('chưa có lộ trình nào thì mời tự tạo lộ trình', async () => {
    gaLapGet();
    await ve(<LoTrinhScreen />);

    await fireEvent.press(await screen.findByLabelText('Tự tạo lộ trình'));
    expect(mockPush).toHaveBeenCalledWith('/tao-lo-trinh');
  });

  test('tải lỗi thì thử lại được', async () => {
    const get = jest
      .spyOn(getMobClient(), 'get')
      .mockRejectedValue(new ApiError('Yêu cầu không hợp lệ.', 400));
    await ve(<LoTrinhScreen />);

    await fireEvent.press(await screen.findByLabelText('Thử lại'));

    await waitFor(() =>
      expect(get.mock.calls.filter(([url]) => url === '/lo-trinh/cua-toi').length).toBeGreaterThan(
        1,
      ),
    );
  });
});

describe('HV-01a Chi tiết lời mời', () => {
  async function mo() {
    await ve(<LoiMoiLoTrinhScreen id="lm" />);
    await screen.findByText(TEN);
  }

  test('hiện PT, lời nhắn, mục tiêu, ghi chú, kế hoạch và theo dõi định kỳ', async () => {
    gaLapGet();
    await mo();

    expect(screen.getByText('PT Nguyễn Thu Trang')).toBeTruthy();
    expect(screen.getByText('Bạn xem kỹ rồi tham gia nhé.')).toBeTruthy();
    expect(await screen.findByText('Giảm mỡ')).toBeTruthy();
    expect(screen.getByText('Ngủ đủ giấc')).toBeTruthy();
    expect(screen.getByText('Phở gà')).toBeTruthy();
    expect(screen.getByText('Cân nặng: 3 lần mỗi tuần')).toBeTruthy();
    expect(screen.queryByText(/^Ảnh cơ thể:/)).toBeNull();
  });

  test('xem được lịch tập của từng tuần', async () => {
    gaLapGet();
    await mo();

    expect(screen.getAllByRole('tab')).toHaveLength(8);
    expect(screen.getByText('Thứ 6 • Upper B')).toBeTruthy();
    await fireEvent.press(screen.getByRole('tab', { name: 'Tuần 4' }));
    expect(screen.queryByText('Thứ 6 • Upper B')).toBeNull();
    expect(screen.getByText('Thứ 2 • Upper A')).toBeTruthy();
  });

  test('bấm Tham gia phải xác nhận; hủy thì chưa gửi gì', async () => {
    gaLapGet();
    const post = jest.spyOn(getMobClient(), 'post');
    await mo();

    await fireEvent.press(screen.getByRole('button', { name: 'Tham gia' }));
    expect(screen.getByText('Tham gia lộ trình?')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Hủy' }));

    expect(screen.queryByText('Tham gia lộ trình?')).toBeNull();
    expect(post).not.toHaveBeenCalled();
    expect(mockBack).not.toHaveBeenCalled();
  });

  test.each([
    ['Tham gia', 'Xác nhận tham gia', '/lo-trinh/lm/tham-gia'],
    ['Từ chối', 'Xác nhận từ chối', '/lo-trinh/lm/tu-choi'],
  ])('xác nhận %s thì gọi API rồi quay lại', async (nut, xacNhan, url) => {
    gaLapGet();
    const post = jest.spyOn(getMobClient(), 'post').mockResolvedValue({ data: undefined });
    await mo();

    await fireEvent.press(screen.getByRole('button', { name: nut }));
    await fireEvent.press(screen.getByRole('button', { name: xacNhan }));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith(url);
  });

  test('API từ chối thì ở lại màn và hiện câu báo', async () => {
    gaLapGet();
    jest
      .spyOn(getMobClient(), 'post')
      .mockRejectedValue(new ApiError('Lộ trình đã đóng nên không trả lời được nữa.', 422));
    await mo();

    await fireEvent.press(screen.getByRole('button', { name: 'Tham gia' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Xác nhận tham gia' }));

    expect(await screen.findByText('Lộ trình đã đóng nên không trả lời được nữa.')).toBeTruthy();
    expect(mockBack).not.toHaveBeenCalled();
  });

  test('đã trả lời rồi thì không còn hai nút', async () => {
    gaLapGet({ trangThaiCuaToi: 'tham_gia' });
    await mo();

    expect(screen.getByText('Bạn đã tham gia lộ trình này.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Tham gia' })).toBeNull();
  });

  test('không có lời mời thì báo không tìm thấy', async () => {
    gaLapGet();
    await ve(<LoiMoiLoTrinhScreen id="khong-co" />);

    expect(await screen.findByText('Không tìm thấy lời mời.')).toBeTruthy();
  });
});

describe('HV-02 của lộ trình thật', () => {
  test('hiện tên và báo chưa có số liệu khi chưa có gì để tính', async () => {
    jest.spyOn(getMobClient(), 'get').mockImplementation(async (url) => {
      if (url !== '/lo-trinh/lm/tien-do') throw new ApiError('Không tìm thấy dữ liệu.', 404);
      return {
        data: {
          ten_lo_trinh: TEN,
          ngay_ket_thuc: congNgay(homNayVietNam(), 55),
          muc_tieu: 'giam_mo',
          can_nang_muc_tieu: null,
          can_nang: [],
          buoi_tap: { da_check: 0, tong: 0 },
          bua_an: { da_check: 0, tong: 0 },
          tuan_thu: null,
          anh: [],
          so_anh_an: 0,
          nhan_xet_moi_nhat: null,
        },
      };
    });
    await ve(<ChiTietLoTrinhScreen id="lm" />);

    expect(await screen.findByText(TEN)).toBeTruthy();
    expect(screen.getByText('Chưa có số liệu tiến độ.')).toBeTruthy();
  });
});
