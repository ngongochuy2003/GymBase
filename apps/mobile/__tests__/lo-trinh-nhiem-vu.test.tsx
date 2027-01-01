import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';
import { AppState } from 'react-native';
import { ApiError } from '@/core/api/api-error';
import { getMobClient } from '@/core/api/mobile-client';
import type { NhiemVuDto } from '@/features/lo-trinh/api/lo-trinh-api';
import { NhacGioSync } from '@/features/lo-trinh/components/nhac-gio-sync';
import { ChiTietLoTrinhHocVienScreen } from '@/features/lo-trinh/screens/chi-tiet-lo-trinh-hoc-vien-screen';
import { LoTrinhScreen } from '@/features/lo-trinh/screens/lo-trinh-screen';
import { homNayVietNam } from '@/features/lo-trinh/utils/ngay';
import { suKienNhacCuaLoTrinh } from '@/features/lo-trinh/utils/nhac-gio';
import { thanhNhiemVuHomNay } from '@/features/lo-trinh/utils/nhiem-vu';
import { AppProviders } from '@/providers/app-providers';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  router: { navigate: jest.fn() },
  useRouter: () => ({ push: mockPush, back: jest.fn(), canGoBack: () => true }),
}));
jest.mock('@/core/auth/session', () => ({
  SessionProvider: ({ children }: PropsWithChildren) => children,
  useSession: () => ({ status: 'authenticated', user: { id: 'toi', ho_ten: 'Minh Quân' } }),
}));
const mockDongBo = jest.fn(async (..._doiSo: unknown[]) => undefined);
jest.mock('@/shared/notifications', () => ({
  SO_NGAY_TOI_DA: 14,
  dongBoNhacGioAsync: (...doiSo: unknown[]) => mockDongBo(...doiSo),
  gopLanGoi: (chay: () => Promise<void>) => chay,
  moKhoaNhacGio: jest.fn(),
  huyNhacCuaNguoiKhacAsync: jest.fn(async () => undefined),
  useThongBaoHeader: () => ({ coChuaDoc: false, moThongBao: jest.fn() }),
  useCaiDatThongBao: jest.requireActual('@/shared/notifications/use-cai-dat-thong-bao')
    .useCaiDatThongBao,
}));
jest.mock('@/shared/components/main-tab-bar', () => ({ MainTabBar: () => null }));

const HOM_NAY = homNayVietNam();

function nhiemVu(id: string, loai: NhiemVuDto['loai'], phan: Partial<NhiemVuDto> = {}): NhiemVuDto {
  return {
    id,
    loai,
    tieu_de: id,
    gio: '07:00',
    mo_tu: '06:45',
    dong_luc: '12:00',
    trang_thai: 'trong_khung',
    ket_qua: null,
    mo_ta: null,
    kcal: null,
    nhom_co: null,
    thoi_luong_phut: null,
    so_bai_tap: null,
    thanh_vien_ids: null,
    da_lam_ids: null,
    check_in_id: null,
    ...phan,
  };
}

const the = (id: string) => ({
  id,
  ten_lo_trinh: 'Săn chắc 8 tuần',
  loai_lo_trinh: 'nhom',
  trang_thai: 'dang_hoat_dong',
  tu_tao: false,
  ngay_bat_dau: HOM_NAY,
  ngay_ket_thuc: HOM_NAY,
  so_tuan: 8,
  tuan_hien_tai: 1,
  tien_do: 0,
  ly_do_dong: null,
  pt: null,
});

const thanhVien = (id: string, ten: string) => ({
  tai_khoan_id: id,
  ten_hien_thi: ten,
  anh_dai_dien_url: null,
  trang_thai: 'tham_gia',
});

function gaLapGet(
  cacNgay: { ngay: string; nhiem_vu: NhiemVuDto[] }[] | Error,
  loaiDaTat: string[] = [],
) {
  return jest.spyOn(getMobClient(), 'get').mockImplementation(async (url) => {
    if (url === '/thong-bao/cai-dat')
      return { data: loaiDaTat.map((loai) => ({ loai_thong_bao: loai, bat: false })) };
    if (url === '/lo-trinh/cua-toi')
      return { data: { loi_moi: [], dang_thuc_hien: [the('lt')], da_ket_thuc: [] } };
    if (url === '/lo-trinh/lt/nhiem-vu') {
      if (cacNgay instanceof Error) throw cacNgay;
      return { data: { cac_ngay: cacNgay } };
    }
    if (url === '/lo-trinh/lt')
      return {
        data: {
          ...the('lt'),
          muc_tieu: null,
          mo_ta: null,
          loi_nhan: null,
          thanh_vien: [thanhVien('a', 'An'), thanhVien('b', 'Bình')],
        },
      };
    if (url === '/lo-trinh/lt/ke-hoach')
      return {
        data: { bua_an: [], lich_tap: [], can_nang_moi_tuan: null, anh_moi_may_tuan: null },
      };
    if (url === '/auth/quyen-han') return { data: { la_pt_da_xac_minh: false } };
    if (url === '/lo-trinh/quan-ly')
      return {
        data: {
          data: [],
          meta: { page: 1, page_size: 20, total: 0, total_page: 0 },
          thong_ke: null,
        },
      };
    throw new ApiError('Không tìm thấy dữ liệu.', 404);
  });
}

async function ve(con: React.ReactElement) {
  await render(<AppProviders>{con}</AppProviders>);
  // Nhiều lượt: query sau chỉ chạy khi màn đã vẽ lại bằng kết quả của query trước.
  for (let i = 0; i < 3; i++) {
    await act(async () => {
      await jest.advanceTimersByTimeAsync(500);
    });
  }
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('HV-01 Nhiệm vụ hôm nay', () => {
  const ngay = [
    {
      ngay: HOM_NAY,
      nhiem_vu: [
        nhiemVu('sang', 'bua_an', { tieu_de: 'Bữa sáng', trang_thai: 'bo_lo', kcal: 550 }),
        nhiemVu('trua', 'bua_an', { tieu_de: 'Bữa trưa', gio: '12:00', mo_ta: 'Cơm gà' }),
        nhiemVu('tap', 'buoi_tap', {
          tieu_de: 'Upper A',
          gio: '17:30',
          trang_thai: 'chua_toi_khung',
        }),
        nhiemVu('can', 'can_nang', { tieu_de: 'Cân nặng' }),
        nhiemVu('toi', 'bua_an', {
          tieu_de: 'Bữa tối',
          gio: '19:00',
          trang_thai: 'da_gui',
          ket_qua: 'da_an',
        }),
      ],
    },
  ];

  test('nút chỉ hiện trong khung; chưa tới khung hoặc bỏ lỡ thì mở form ở chế độ chỉ xem', async () => {
    gaLapGet(ngay);
    await ve(<LoTrinhScreen />);

    expect(screen.getByText('Nhiệm vụ hôm nay')).toBeTruthy();
    expect(screen.getByText('1/4 hoàn thành')).toBeTruthy();
    // Cân nặng nằm ở khối riêng, không tính vào số hoàn thành của nhiệm vụ hôm nay.
    expect(screen.getByText('Theo dõi định kỳ')).toBeTruthy();
    expect(screen.getAllByText('Check-in ngay')).toHaveLength(1);
    expect(screen.getAllByText('Ghi ngay')).toHaveLength(1);

    await fireEvent.press(screen.getByLabelText('Bữa sáng – 07:00, ≈ 550 kcal, Bỏ lỡ'));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/check-in-bua-an',
      params: { loTrinhId: 'lt', nhiemVuId: 'sang', chiXem: 'bo_lo' },
    });
    await fireEvent.press(screen.getByLabelText('Buổi tập – 17:30, Upper A'));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/check-in-buoi-tap',
      params: { loTrinhId: 'lt', nhiemVuId: 'tap', chiXem: 'sap_toi' },
    });
    mockPush.mockClear();

    await fireEvent.press(screen.getByLabelText('Bữa trưa – 12:00, Cơm gà'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/check-in-bua-an',
      params: { loTrinhId: 'lt', nhiemVuId: 'trua' },
    });
  });

  test('PT yêu cầu bổ sung thì có nhãn riêng và mở chi tiết check-in', async () => {
    gaLapGet([
      {
        ngay: HOM_NAY,
        nhiem_vu: [
          nhiemVu('Bữa phụ', 'bua_an', {
            trang_thai: 'can_bo_sung',
            ket_qua: 'da_an',
            check_in_id: 'ci',
          }),
        ],
      },
    ]);
    await ve(<LoTrinhScreen />);

    expect(screen.getByText('Cần bổ sung')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Bữa phụ – 07:00, Cần bổ sung'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/chi-tiet-check-in',
      params: { checkInId: 'ci' },
    });
  });

  test('hôm nay không có nhiệm vụ thì ẩn khối', async () => {
    gaLapGet([{ ngay: HOM_NAY, nhiem_vu: [] }]);
    await ve(<LoTrinhScreen />);

    expect(screen.getByText('Săn chắc 8 tuần')).toBeTruthy();
    expect(screen.queryByText('Nhiệm vụ hôm nay')).toBeNull();
  });

  test('tải lại theo phút để khung đóng mở kịp', async () => {
    const get = gaLapGet(ngay);
    await ve(<LoTrinhScreen />);
    const soLan = () => get.mock.calls.filter(([url]) => url === '/lo-trinh/lt/nhiem-vu').length;
    const truoc = soLan();

    await act(async () => {
      await jest.advanceTimersByTimeAsync(61_000);
    });

    expect(soLan()).toBeGreaterThan(truoc);
  });
});

describe('PT-03 Lịch trình hôm nay', () => {
  test('trạng thái chung của nhóm và ảnh người đã check-in', async () => {
    gaLapGet([
      {
        ngay: HOM_NAY,
        nhiem_vu: [
          nhiemVu('sang', 'bua_an', {
            tieu_de: 'Bữa sáng',
            thanh_vien_ids: ['a', 'b'],
            da_lam_ids: ['a'],
          }),
          // Bình vào sau khi khung này đóng nên không tính.
          nhiemVu('trua', 'bua_an', {
            tieu_de: 'Bữa trưa',
            thanh_vien_ids: ['a'],
            da_lam_ids: ['a'],
          }),
          nhiemVu('tap', 'buoi_tap', {
            tieu_de: 'Upper A',
            gio: '17:30',
            trang_thai: 'chua_toi_khung',
            thanh_vien_ids: ['a', 'b'],
            da_lam_ids: [],
          }),
          nhiemVu('toi', 'bua_an', {
            tieu_de: 'Bữa tối',
            mo_ta: 'Phở bò',
            trang_thai: 'bo_lo',
            thanh_vien_ids: ['a', 'b'],
            da_lam_ids: [],
          }),
          // Cả hai vào sau khi khung đóng: không ai phải làm nên không phải "quá hạn".
          nhiemVu('khong-ai', 'bua_an', {
            tieu_de: 'Bữa phụ',
            trang_thai: 'bo_lo',
            thanh_vien_ids: [],
            da_lam_ids: [],
          }),
        ],
      },
    ]);
    await ve(<ChiTietLoTrinhHocVienScreen id="lt" />);

    expect(screen.getByText('1/2 đã check-in')).toBeTruthy();
    expect(screen.getByText('Chờ check-in')).toBeTruthy();
    expect(screen.getByText('Đã hoàn thành')).toBeTruthy();
    expect(screen.getByText('Sắp tới 17:30')).toBeTruthy();
    expect(screen.getByText('Quá hạn')).toBeTruthy();
    expect(screen.queryByText('Bữa phụ')).toBeNull();
    expect(screen.getAllByLabelText('1 người đã check-in')).toHaveLength(2);
    // Chỉ dòng đang chờ mới ghi "Chờ học viên check-in"; dòng quá hạn ghi món.
    expect(screen.queryByText('Chờ học viên check-in')).toBeNull();
    expect(screen.getByText('Phở bò')).toBeTruthy();
  });

  test('không tải được thì báo chưa xem được', async () => {
    gaLapGet(new ApiError('Lỗi.', 400));
    await ve(<ChiTietLoTrinhHocVienScreen id="lt" />);

    expect(screen.getByText('Chưa xem được lịch trình hôm nay.')).toBeTruthy();
  });
});

describe('đồng bộ nhắc giờ', () => {
  // 24/11 12:00 giờ Việt Nam.
  const NGAY = [
    {
      ngay: '2026-11-24',
      nhiem_vu: [
        nhiemVu('sang', 'bua_an', { trang_thai: 'da_gui' }),
        nhiemVu('tap', 'buoi_tap', { gio: '17:30', trang_thai: 'chua_toi_khung' }),
        nhiemVu('can', 'can_nang'),
      ],
    },
    {
      ngay: '2026-11-25',
      nhiem_vu: [nhiemVu('sang', 'bua_an', { trang_thai: 'chua_toi_khung' })],
    },
  ];
  // Giờ Việt Nam đổi sang giờ của máy, để test không phụ thuộc múi giờ nơi chạy.
  const gioMay = (loai: string, ma: string, ngay: string, gio: string) => {
    const luc = new Date(`${ngay}T${gio}:00+07:00`);
    const hai = (n: number) => String(n).padStart(2, '0');
    return {
      loai,
      maSuKien: ma,
      ngay: `${luc.getFullYear()}-${hai(luc.getMonth() + 1)}-${hai(luc.getDate())}`,
      gio: `${hai(luc.getHours())}:${hai(luc.getMinutes())}`,
      loTrinhId: ma.split(':')[0],
      nhiemVuId: ma.split(':')[1],
    };
  };

  test('đặt nhắc ăn, nhắc tập, nhắc cân nặng theo lịch từ API, bỏ việc đã gửi', async () => {
    const get = gaLapGet(NGAY);
    await ve(<NhacGioSync />);

    expect(get).toHaveBeenCalledWith('/lo-trinh/lt/nhiem-vu', { params: { so_ngay: 15 } });
    expect(mockDongBo.mock.calls.at(-1)?.[0]).toEqual([
      gioMay('nhac_tap', 'lt:tap', '2026-11-24', '17:30'),
      gioMay('nhac_can_nang', 'lt:can', '2026-11-24', '07:00'),
      gioMay('nhac_an', 'lt:sang', '2026-11-25', '07:00'),
    ]);
  });

  test('loại đã tắt trong cài đặt thì không đặt nhắc', async () => {
    gaLapGet(NGAY, ['nhac_tap', 'nhac_an']);
    await ve(<NhacGioSync />);

    expect(mockDongBo.mock.calls.at(-1)?.[0]).toEqual([
      gioMay('nhac_can_nang', 'lt:can', '2026-11-24', '07:00'),
    ]);
  });

  test('hai lộ trình cùng giờ ăn thì chỉ nhắc một lần, mã sự kiện theo lộ trình và dòng lịch', () => {
    const cacNgay = [
      {
        ngay: '2026-11-25',
        nhiem_vu: [nhiemVu('sang', 'bua_an', { trang_thai: 'chua_toi_khung' })],
      },
    ];

    expect(
      suKienNhacCuaLoTrinh([
        { loTrinhId: 'lt1', cacNgay },
        { loTrinhId: 'lt2', cacNgay },
      ]),
    ).toEqual([gioMay('nhac_an', 'lt1:sang', '2026-11-25', '07:00')]);
  });

  test('cân nặng, ảnh cơ thể chưa ghi cũng được nhắc; đã ghi thì thôi', () => {
    const cacNgay = [
      {
        ngay: '2026-11-25',
        nhiem_vu: [
          nhiemVu('can', 'can_nang', { gio: '07:00', trang_thai: 'trong_khung' }),
          nhiemVu('anh', 'anh_co_the', { gio: '08:00', trang_thai: 'da_ghi' }),
        ],
      },
    ];

    expect(suKienNhacCuaLoTrinh([{ loTrinhId: 'lt1', cacNgay }])).toEqual([
      gioMay('nhac_can_nang', 'lt1:can', '2026-11-25', '07:00'),
    ]);
  });

  test('chưa tải được lịch thì giữ nguyên nhắc đã đặt', async () => {
    gaLapGet(new ApiError('Lỗi.', 400));
    await ve(<NhacGioSync />);

    expect(mockDongBo).not.toHaveBeenCalled();
  });

  test('quay lại app thì đồng bộ lại', async () => {
    let doiTrangThai: ((s: string) => void) | undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, nghe) => {
      doiTrangThai = nghe as (s: string) => void;
      return { remove: jest.fn() } as never;
    });
    gaLapGet(NGAY);
    await ve(<NhacGioSync />);
    const soLan = mockDongBo.mock.calls.length;

    await act(async () => {
      doiTrangThai?.('active');
    });

    expect(mockDongBo.mock.calls.length).toBeGreaterThan(soLan);
  });
});

test('buổi để tên mặc định thì dòng phụ không lặp lại "Buổi tập" (P17-08)', () => {
  const moTa = (tieu_de: string) => thanhNhiemVuHomNay(nhiemVu('b', 'buoi_tap', { tieu_de })).moTa;

  expect(moTa('Buổi tập')).toBe('');
  expect(moTa('Upper A')).toBe('Upper A');
});
