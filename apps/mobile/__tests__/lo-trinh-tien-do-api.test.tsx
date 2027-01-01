import { fireEvent, screen } from '@testing-library/react-native';
import { ApiError } from '@/core/api/api-error';
import { getMobClient } from '@/core/api/mobile-client';
import {
  thanhTheQuanLy,
  type LichSuDto,
  type TienDoDto,
} from '@/features/lo-trinh/api/lo-trinh-api';
import { TheLoTrinhQuanLy } from '@/features/lo-trinh/components/the-lo-trinh-quan-ly';
import { AnhTheoMocScreen } from '@/features/lo-trinh/screens/anh-theo-moc-screen';
import { ChiTietCanNangScreen } from '@/features/lo-trinh/screens/chi-tiet-can-nang-screen';
import { ChiTietLoTrinhHocVienScreen } from '@/features/lo-trinh/screens/chi-tiet-lo-trinh-hoc-vien-screen';
import { ChiTietLoTrinhScreen } from '@/features/lo-trinh/screens/chi-tiet-lo-trinh-screen';
import { LichSuCheckInScreen } from '@/features/lo-trinh/screens/lich-su-check-in-screen';
import * as ngay from '@/features/lo-trinh/utils/ngay';
import { congNgay, homNayVietNam, ngayNganGon } from '@/features/lo-trinh/utils/ngay';
import { choTai, KE_HOACH, veMan } from '../test-helpers/gia-lap-check-in';

// Animation chạy trên luồng UI của native; trong test dùng bản giả.
// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  useRouter: () => ({ push: mockPush, back: jest.fn(), canGoBack: () => true }),
}));

beforeEach(() => {
  jest.useFakeTimers();
  mockPush.mockClear();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const TIEN_DO: TienDoDto = {
  ten_lo_trinh: 'Tăng cơ 8 tuần',
  ngay_ket_thuc: congNgay(homNayVietNam(), 20),
  muc_tieu: 'tang_co',
  can_nang_muc_tieu: { bat_dau: 60, muc_tieu: 70 },
  can_nang: [
    { ghi_luc: '2026-11-02T00:00:00Z', tuan: 1, can_nang_kg: 61 },
    { ghi_luc: '2026-11-05T00:00:00Z', tuan: 1, can_nang_kg: 62 },
    { ghi_luc: '2026-11-09T00:00:00Z', tuan: 2, can_nang_kg: 63.5 },
  ],
  buoi_tap: { da_check: 3, tong: 5 },
  bua_an: { da_check: 8, tong: 9 },
  tuan_thu: 79,
  anh: [
    {
      chi_so_id: 'a1',
      ghi_luc: '2026-11-02T00:00:00Z',
      tuan: 1,
      url: 'https://anh/1.jpg',
      che_do_xem_anh: 'rieng_tu',
    },
    {
      chi_so_id: 'a3',
      ghi_luc: '2026-11-16T00:00:00Z',
      tuan: 3,
      url: 'https://anh/3.jpg',
      che_do_xem_anh: 'cho_pt',
    },
  ],
  so_anh_an: 0,
  nhan_xet_moi_nhat: {
    nguoi_danh_gia: { tai_khoan_id: 'pt', ten_hien_thi: 'PT Đức Anh', anh_dai_dien_url: null },
    nhan_xet: 'Giữ nhịp này nhé',
    ngay_danh_gia: new Date().toISOString(),
  },
};

const TRONG: TienDoDto = {
  ...TIEN_DO,
  can_nang_muc_tieu: null,
  can_nang: [],
  buoi_tap: { da_check: 0, tong: 0 },
  bua_an: { da_check: 0, tong: 0 },
  tuan_thu: null,
  anh: [],
  nhan_xet_moi_nhat: null,
};

type Dong = LichSuDto['data'][number];

const dong = (phan: Partial<Dong> = {}): Dong => ({
  check_in_id: 'ci1',
  lich_nhiem_vu_id: 'bua',
  hoc_vien: { tai_khoan_id: 'hv', ten_hien_thi: 'Minh Quân', anh_dai_dien_url: null },
  ngay: '2026-11-10',
  tuan: 2,
  loai: 'bua_an',
  tieu_de: 'Bữa sáng',
  gio: '07:00',
  mo_ta: 'Yến mạch',
  nhom_co: null,
  kcal: 550,
  trang_thai: 'dat',
  ket_qua: 'da_an',
  gui_luc: '2026-11-10T00:00:00Z',
  anh_url: null,
  ...phan,
});

const BO_LO = dong({
  check_in_id: null,
  lich_nhiem_vu_id: 'tap',
  ngay: '2026-11-09',
  loai: 'buoi_tap',
  tieu_de: 'Upper A',
  gio: '17:30',
  mo_ta: null,
  nhom_co: 'Ngực',
  kcal: null,
  trang_thai: 'bo_lo',
  ket_qua: null,
  gui_luc: null,
});

const lichSu = (data: Dong[], page = 1, totalPage = 1): LichSuDto => ({
  data,
  meta: { page, page_size: 20, total: data.length, total_page: totalPage },
  so_luong: { cho_kiem_tra: 2, dat: 5, can_dieu_chinh: 1, bo_lo: 3 },
});

const CHI_TIET = {
  id: 'lt',
  ten_lo_trinh: 'Tăng cơ 8 tuần',
  loai_lo_trinh: 'nhom',
  trang_thai: 'hoan_thanh',
  tu_tao: false,
  ngay_bat_dau: '2026-11-02',
  ngay_ket_thuc: '2026-12-27',
  so_tuan: 8,
  tuan_hien_tai: 5,
  tien_do: 50,
  muc_tieu: 'tang_co',
  mo_ta: null,
  loi_nhan: null,
  ly_do_dong: 'Xong sớm',
  pt: { tai_khoan_id: 'pt', ten_hien_thi: 'PT Đức Anh', anh_dai_dien_url: null },
  thanh_vien: [
    { tai_khoan_id: 'hv', ten_hien_thi: 'Minh Quân', trang_thai: 'da_ket_thuc' },
    { tai_khoan_id: 'hv2', ten_hien_thi: 'Mai Anh', trang_thai: 'cham_dut' },
    { tai_khoan_id: 'hv3', ten_hien_thi: 'Gia Phúc', trang_thai: 'da_huy' },
  ].map((t) => ({ ...t, anh_dai_dien_url: null })),
};

type Params = Record<string, unknown>;

const DANG_CHAY = { ...CHI_TIET, trang_thai: 'dang_hoat_dong', ly_do_dong: null };

/** HTTP giả của lộ trình `lt`. */
function gaLap({
  chiTiet = CHI_TIET,
  tienDo = (_p: Params): TienDoDto => TIEN_DO,
  history = (_p: Params): LichSuDto => lichSu([dong(), BO_LO]),
}: {
  chiTiet?: typeof DANG_CHAY | typeof CHI_TIET;
  tienDo?: (p: Params) => TienDoDto;
  history?: (p: Params) => LichSuDto;
} = {}) {
  return jest.spyOn(getMobClient(), 'get').mockImplementation(async (url, cauHinh) => {
    const params = (cauHinh?.params ?? {}) as Params;
    if (url === '/lo-trinh/lt/tien-do') return { data: tienDo(params) };
    if (url === '/lo-trinh/lt/lich-su-check-in') return { data: history(params) };
    if (url === '/lo-trinh/lt') return { data: chiTiet };
    if (url === '/lo-trinh/lt/ke-hoach') return { data: KE_HOACH };
    if (url === '/lo-trinh/lt/nhiem-vu') return { data: { cac_ngay: [] } };
    if (url === '/check-in/cho-duyet')
      return { data: { data: [], meta: { page: 1, page_size: 20, total: 0, total_page: 0 } } };
    if (url === '/danh-muc')
      return {
        data: [{ ma_dinh_danh: 'muc_tieu_tap_luyen', items: [{ ma: 'tang_co', ten: 'Tăng cơ' }] }],
      };
    throw new ApiError('Không tìm thấy dữ liệu.', 404);
  });
}

/** Chờ query và animation đếm số. */
async function cho() {
  await choTai();
  await choTai();
}

describe('HV-02 tiến độ thật', () => {
  test('lộ trình đang thực hiện: ba tab, vào "Hôm nay"; Kế hoạch là dòng gọn bấm để mở', async () => {
    const get = gaLap();
    const goc = get.getMockImplementation()!;
    get.mockImplementation(async (url, cauHinh) =>
      url === '/lo-trinh/lt'
        ? { data: { ...CHI_TIET, trang_thai: 'dang_hoat_dong', ly_do_dong: null } }
        : goc(url, cauHinh),
    );
    await veMan(<ChiTietLoTrinhScreen id="lt" />);
    await cho();

    expect(screen.getByRole('tab', { name: 'Hôm nay', selected: true })).toBeTruthy();
    expect(screen.getByText('Hôm nay chưa có nhiệm vụ.')).toBeTruthy();

    await fireEvent.press(screen.getByRole('tab', { name: 'Kế hoạch' }));
    expect(screen.getByText('Kế hoạch dinh dưỡng')).toBeTruthy();
    expect(screen.queryByText('Khoai lang, cá hồi')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Bữa tối' }));
    expect(screen.getByText('Khoai lang, cá hồi')).toBeTruthy();

    await fireEvent.press(screen.getByRole('tab', { name: 'Tiến độ' }));
    await cho();
    expect(screen.getByText('Tăng cơ')).toBeTruthy();
    expect(screen.getByText('63,5 kg')).toBeTruthy();
    expect(screen.getByText('6,5 kg')).toBeTruthy();
  });

  test('tab Kế hoạch mở đúng tuần hiện tại; nhiệm vụ hôm nay tải lỗi thì báo lỗi và thử lại được', async () => {
    const get = gaLap();
    const goc = get.getMockImplementation()!;
    let lanGoi = 0;
    get.mockImplementation(async (url, cauHinh) => {
      if (url === '/lo-trinh/lt')
        return { data: { ...CHI_TIET, trang_thai: 'dang_hoat_dong', ly_do_dong: null } };
      if (url === '/lo-trinh/lt/nhiem-vu') {
        lanGoi += 1;
        if (lanGoi === 1) throw new ApiError('Máy chủ đang bận.', 400);
      }
      return goc(url, cauHinh);
    });
    await veMan(<ChiTietLoTrinhScreen id="lt" />);
    await cho();

    expect(screen.getByText('Không tải được dữ liệu.')).toBeTruthy();
    expect(screen.queryByText('Hôm nay chưa có nhiệm vụ.')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Thử lại'));
    await cho();
    expect(screen.getByText('Hôm nay chưa có nhiệm vụ.')).toBeTruthy();

    await fireEvent.press(screen.getByRole('tab', { name: 'Kế hoạch' }));
    expect(screen.getByRole('tab', { name: /^Tuần 5/, selected: true })).toBeTruthy();
  });

  test('hiện mục tiêu, cân nặng, số đã check, tuân thủ, ảnh theo mốc và nhận xét của PT', async () => {
    const get = gaLap();
    await veMan(<ChiTietLoTrinhScreen id="lt" />);
    await cho();

    expect(get).toHaveBeenCalledWith('/lo-trinh/lt/tien-do', {
      params: { hoc_vien_id: undefined },
    });
    expect(screen.getByText('Tăng cơ 8 tuần')).toBeTruthy();
    expect(screen.getByText('Tăng cơ')).toBeTruthy();
    expect(screen.getByText('63,5 kg')).toBeTruthy();
    expect(screen.getByText('6,5 kg')).toBeTruthy();
    expect(screen.getByText('35%')).toBeTruthy();
    // Lộ trình mẫu đã đóng nên không đếm ngày còn lại nữa.
    expect(screen.getByText('Đã tăng 3,5 kg • Đã kết thúc')).toBeTruthy();
    expect(screen.queryByText(/Còn \d+ ngày/)).toBeNull();
    expect(screen.getByText('Cân nặng 2 tuần')).toBeTruthy();
    expect(screen.getByText('/5')).toBeTruthy();
    expect(screen.getByText('/9')).toBeTruthy();
    expect(screen.getByText('79%')).toBeTruthy();
    expect(screen.getByLabelText('Ảnh cơ thể tuần 1')).toBeTruthy();
    expect(screen.getByLabelText('Ảnh cơ thể tuần 3')).toBeTruthy();
    expect(screen.getByText('Giữ nhịp này nhé')).toBeTruthy();
    expect(screen.getByText('PT Đức Anh')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Chi tiết Cân nặng 2 tuần'));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/chi-tiet-can-nang',
      params: { id: 'lt' },
    });
    await fireEvent.press(screen.getByLabelText('Xem tất cả Ảnh cơ thể theo mốc'));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/anh-theo-moc', params: { id: 'lt' } });
    await fireEvent.press(screen.getByLabelText('Bữa ăn đã check'));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/lich-su-check-in',
      params: { id: 'lt', loai: 'bua_an' },
    });
    // Ô tuân thủ kế hoạch tính cả hai loại nên mở lịch sử không lọc.
    await fireEvent.press(screen.getByLabelText('Tuân thủ kế hoạch'));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/lich-su-check-in',
      params: { id: 'lt', loai: 'tat_ca' },
    });
  });

  // Giảm 70 → 65 mà đang 72 là đã tăng; tăng 60 → 70 mà đang 58 là đã giảm.
  test.each([
    [70, 65, 72, /Đã tăng 2,0 kg/],
    [60, 70, 58, /Đã giảm 2,0 kg/],
    [70, 65, 68, /Đã giảm 2,0 kg/],
  ])('mục tiêu %i → %i, đang %i thì ghi theo chiều thay đổi thật', async (tu, den, kg, chu) => {
    gaLap({
      tienDo: () => ({
        ...TIEN_DO,
        can_nang_muc_tieu: { bat_dau: tu, muc_tieu: den },
        can_nang: [{ ghi_luc: '2026-11-02T00:00:00Z', tuan: 1, can_nang_kg: kg }],
      }),
    });
    await veMan(<ChiTietLoTrinhScreen id="lt" />);
    await cho();

    expect(screen.getByText(chu)).toBeTruthy();
  });

  test.each([
    ['HV-02', <ChiTietLoTrinhScreen key="hv" id="lt" />, 'Tiến độ'],
    ['tab Tiến độ của PT-03', <ChiTietLoTrinhHocVienScreen key="pt" id="lt" />, 'Tiến độ'],
  ])('%s đếm ngày còn lại theo hôm nay ở Việt Nam, không theo giờ máy', async (_, man, tab) => {
    // Máy đặt múi giờ khác thì ngày của máy lệch ngày Việt Nam.
    jest.spyOn(ngay, 'homNayVietNam').mockReturnValue('2026-11-01');
    gaLap({
      chiTiet: DANG_CHAY,
      tienDo: () => ({ ...TIEN_DO, ngay_ket_thuc: '2026-11-11' }),
    });
    await veMan(man);
    await cho();
    await fireEvent.press(screen.getByRole('tab', { name: tab }));
    await cho();

    expect(screen.getByText(/• Còn 10 ngày/)).toBeTruthy();
  });

  test.each([
    ['có số mục tiêu', TIEN_DO.can_nang_muc_tieu],
    ['chưa đặt số mục tiêu', null],
  ])('PT xem lộ trình đã đóng, %s: ghi "Đã kết thúc", không đếm ngày', async (_, mucTieu) => {
    gaLap({ tienDo: () => ({ ...TIEN_DO, can_nang_muc_tieu: mucTieu }) });
    await veMan(<ChiTietLoTrinhHocVienScreen id="lt" />);
    await cho();
    await fireEvent.press(screen.getByRole('tab', { name: 'Tiến độ' }));
    await cho();

    expect(screen.getByText(/Đã kết thúc$/)).toBeTruthy();
    expect(screen.queryByText(/Còn \d+ ngày/)).toBeNull();
  });

  test('chưa đặt số mục tiêu thì ghi mục tiêu tập luyện, không vẽ phần trăm', async () => {
    gaLap({
      chiTiet: DANG_CHAY,
      tienDo: () => ({ ...TIEN_DO, can_nang_muc_tieu: null, tuan_thu: null }),
    });
    await veMan(<ChiTietLoTrinhScreen id="lt" />);
    await cho();
    await fireEvent.press(screen.getByRole('tab', { name: 'Tiến độ' }));
    await cho();

    expect(screen.getByText('Tăng cơ')).toBeTruthy();
    expect(screen.getAllByText('Còn 20 ngày').length).toBeGreaterThan(0);
    expect(screen.queryByText(/→/)).toBeNull();
    expect(screen.queryByText(/Đã tăng/)).toBeNull();
    expect(screen.getByText('—')).toBeTruthy();
  });

  test('chưa có gì thì báo chưa có số liệu', async () => {
    gaLap({ tienDo: () => TRONG });
    await veMan(<ChiTietLoTrinhScreen id="lt" />);
    await cho();

    expect(screen.getByText('Chưa có số liệu tiến độ.')).toBeTruthy();
    expect(screen.queryByText('Ảnh cơ thể theo mốc')).toBeNull();
  });
});

describe('HV-07a theo dõi cân nặng', () => {
  test('liệt kê từng lần cân và so với mục tiêu', async () => {
    gaLap();
    await veMan(<ChiTietCanNangScreen id="lt" />);
    await cho();

    expect(screen.getByText('+3,5 kg so với lúc bắt đầu')).toBeTruthy();
    expect(screen.getByText('6,5 kg')).toBeTruthy();
    expect(screen.getByText('3 lần')).toBeTruthy();
    expect(screen.getByText('Tuần 1 • Lần 2')).toBeTruthy();
    expect(screen.getByText('Tuần 2 • Lần 1')).toBeTruthy();
  });

  test('đi ngược hướng mục tiêu thì "Còn lại" vẫn là khoảng cách tới đích', async () => {
    gaLap({
      tienDo: () => ({
        ...TIEN_DO,
        can_nang_muc_tieu: { bat_dau: 70, muc_tieu: 65 },
        can_nang: [{ ghi_luc: '2026-11-02T00:00:00Z', tuan: 1, can_nang_kg: 72 }],
      }),
    });
    await veMan(<ChiTietCanNangScreen id="lt" />);
    await cho();

    expect(screen.getByText('+2,0 kg so với lúc bắt đầu')).toBeTruthy();
    expect(screen.getByText('7,0 kg')).toBeTruthy();
  });

  test.each([
    ['giảm cân vượt đích', 70, 65, 63],
    ['tăng cân vượt đích', 60, 70, 72],
  ])('%s thì "Còn lại" về 0 chứ không dương', async (_ten, batDau, mucTieu, hienTai) => {
    gaLap({
      tienDo: () => ({
        ...TIEN_DO,
        can_nang_muc_tieu: { bat_dau: batDau, muc_tieu: mucTieu },
        can_nang: [{ ghi_luc: '2026-11-02T00:00:00Z', tuan: 1, can_nang_kg: hienTai }],
      }),
    });
    await veMan(<ChiTietCanNangScreen id="lt" />);
    await cho();

    expect(screen.getByText('Còn lại')).toBeTruthy();
    // Chênh 2 kg so với đích nhưng đã vượt nên không còn gì để đi.
    expect(screen.queryByText('2,0 kg')).toBeNull();
  });

  test('chưa đặt mục tiêu thì so với lần cân đầu và không có ô mục tiêu', async () => {
    gaLap({ tienDo: () => ({ ...TIEN_DO, can_nang_muc_tieu: null }) });
    await veMan(<ChiTietCanNangScreen id="lt" />);
    await cho();

    expect(screen.getByText('+2,5 kg so với lúc bắt đầu')).toBeTruthy();
    expect(screen.queryByText('Mục tiêu')).toBeNull();
  });
});

describe('HV-07b ảnh theo mốc', () => {
  test('đổi được chế độ xem của ảnh ngày trước', async () => {
    let cheDo: 'rieng_tu' | 'cho_pt' = 'rieng_tu';
    gaLap({
      tienDo: () => ({
        ...TIEN_DO,
        anh: [{ ...TIEN_DO.anh[0]!, che_do_xem_anh: cheDo }, TIEN_DO.anh[1]!],
      }),
    });
    const put = jest.spyOn(getMobClient(), 'put').mockImplementation(async () => {
      cheDo = 'cho_pt';
      return { data: undefined };
    });
    await veMan(<AnhTheoMocScreen id="lt" />);
    await cho();
    expect(screen.getByText('Chỉ mình tôi')).toBeTruthy();
    expect(screen.getByText('Cách nhau 2 tuần')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Đổi chế độ xem ảnh tuần 1'));
    expect(put).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('radio', { name: 'Cho PT xem ảnh tuần 1' }));
    await cho();

    expect(put).toHaveBeenCalledWith('/chi-so/a1/che-do-xem', { che_do_xem_anh: 'cho_pt' });
    expect(screen.getAllByText('Cho PT xem')).toHaveLength(2);
    expect(screen.queryByText('Chỉ mình tôi')).toBeNull();
  });

  test('lộ trình tự tạo không có PT nên không hiện chỗ chọn ai xem ảnh (BUG-048)', async () => {
    const goc = gaLap().getMockImplementation()!;
    jest.spyOn(getMobClient(), 'get').mockImplementation(async (url, cauHinh) =>
      url === '/lo-trinh/lt' ? { data: { ...CHI_TIET, tu_tao: true } } : goc(url, cauHinh),
    );
    await veMan(<AnhTheoMocScreen id="lt" />);
    await cho();
    expect(screen.getByText('Cách nhau 2 tuần')).toBeTruthy();
    expect(screen.queryByText('Cho PT xem')).toBeNull();
    expect(screen.queryByText('Đổi chế độ xem')).toBeNull();
  });

  test('đổi mốc so sánh thì ảnh và khoảng cách đổi theo', async () => {
    gaLap();
    await veMan(<AnhTheoMocScreen id="lt" />);
    await cho();
    expect(screen.getByRole('radio', { name: 'Mốc trước Tuần 1', checked: true })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Mốc sau Tuần 3', checked: true })).toBeTruthy();

    await fireEvent.press(screen.getByRole('radio', { name: 'Mốc trước Tuần 3' }));

    expect(screen.queryByLabelText('Ảnh cơ thể tuần 1')).toBeNull();
    expect(screen.getByText('Cùng một mốc')).toBeTruthy();
  });

  test('chưa có ảnh thì báo, lộ trình không xem được thì báo không tìm thấy', async () => {
    gaLap({ tienDo: () => TRONG });
    await veMan(<AnhTheoMocScreen id="lt" />);
    await cho();
    expect(screen.getByText(/^Chưa có ảnh nào\./)).toBeTruthy();

    await veMan(<ChiTietCanNangScreen id="khac" />);
    await cho();
    expect(screen.getByText('Không tìm thấy lộ trình.')).toBeTruthy();
  });

  test('đổi không được thì báo, giữ chế độ cũ', async () => {
    gaLap();
    jest.spyOn(getMobClient(), 'put').mockRejectedValue(new ApiError('Dịch vụ đang bận.', 503));
    await veMan(<AnhTheoMocScreen id="lt" />);
    await cho();

    await fireEvent.press(screen.getByLabelText('Đổi chế độ xem ảnh tuần 3'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Chỉ mình tôi ảnh tuần 3' }));
    await cho();

    expect(screen.getByText('Dịch vụ đang bận.')).toBeTruthy();
    expect(
      screen.getByRole('radio', { name: 'Cho PT xem ảnh tuần 3', checked: true }),
    ).toBeTruthy();
  });
});

describe('HV-07c lịch sử check-in', () => {
  test('lọc ở server, đếm đã check, có dòng bỏ lỡ và mở được check-in', async () => {
    const get = gaLap();
    await veMan(<LichSuCheckInScreen id="lt" loai="buoi_tap" />);
    await cho();

    expect(get).toHaveBeenCalledWith('/lo-trinh/lt/lich-su-check-in', {
      params: { loai: 'buoi_tap', page: 1, page_size: 20 },
    });
    // 2 chờ duyệt + 5 đã duyệt + 1 cần bổ sung trên 11 nhiệm vụ đến hạn.
    expect(screen.getByText('Đã check 8/11')).toBeTruthy();
    expect(screen.getByText('10/11 • Tuần 2')).toBeTruthy();
    // Một ở chip lọc, một ở dòng bỏ lỡ.
    expect(screen.getAllByText('Bỏ lỡ')).toHaveLength(2);
    expect(
      screen.getByLabelText(/^Buổi tập Upper A – \d\d:\d\d ngày 09\/11$/).props.accessibilityState.disabled,
    ).toBe(true);

    await fireEvent.press(screen.getByLabelText('Bữa sáng – 07:00 ngày 10/11'));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/chi-tiet-check-in',
      params: { checkInId: 'ci1' },
    });

    await fireEvent.press(screen.getByLabelText('Lọc kết quả Bỏ lỡ'));
    await cho();
    expect(get).toHaveBeenLastCalledWith('/lo-trinh/lt/lich-su-check-in', {
      params: { loai: 'buoi_tap', ket_qua: 'bo_lo', page: 1, page_size: 20 },
    });
  });

  test('buổi tập để tên mặc định thì không lặp chữ "Buổi tập" (H-01)', async () => {
    gaLap({ history: () => lichSu([dong({ loai: 'buoi_tap', tieu_de: 'Buổi tập', gio: '06:00' })]) });
    await veMan(<LichSuCheckInScreen id="lt" />);
    await cho();

    expect(screen.getByText('Buổi tập – 06:00')).toBeTruthy();
  });

  test('tải thêm trang sau', async () => {
    gaLap({
      history: (p) =>
        p.page === 1
          ? lichSu([dong()], 1, 2)
          : lichSu([dong({ check_in_id: 'ci2', ngay: '2026-11-08' })], 2, 2),
    });
    await veMan(<LichSuCheckInScreen id="lt" />);
    await cho();

    await fireEvent.press(screen.getByLabelText('Xem thêm lịch sử'));
    await cho();

    expect(screen.getByLabelText('Bữa sáng – 07:00 ngày 08/11')).toBeTruthy();
    expect(screen.queryByLabelText('Xem thêm lịch sử')).toBeNull();
  });

  test('danh sách đổi giữa hai lần tải nên một dòng nằm ở cả hai trang thì chỉ hiện một lần', async () => {
    gaLap({
      history: (p) =>
        p.page === 1
          ? lichSu([dong()], 1, 2)
          : lichSu([dong(), dong({ lich_nhiem_vu_id: 'bua-2', ngay: '2026-11-08' })], 2, 2),
    });
    await veMan(<LichSuCheckInScreen id="lt" />);
    await cho();

    await fireEvent.press(screen.getByLabelText('Xem thêm lịch sử'));
    await cho();

    expect(screen.getAllByLabelText('Bữa sáng – 07:00 ngày 10/11')).toHaveLength(1);
    expect(screen.getByLabelText('Bữa sáng – 07:00 ngày 08/11')).toBeTruthy();
  });

  test('không xem được thì báo không tìm thấy', async () => {
    gaLap();
    await veMan(<LichSuCheckInScreen id="khac" />);
    await cho();

    expect(screen.getByText('Không tìm thấy lộ trình.')).toBeTruthy();
  });
});

describe('PT-03 tiến độ và check-in', () => {
  const moPt03 = async (tab: 'Tiến độ' | 'Hôm nay') => {
    await veMan(<ChiTietLoTrinhHocVienScreen id="lt" />);
    await cho();
    await fireEvent.press(screen.getByRole('tab', { name: tab }));
    await cho();
  };

  test('tab Tiến độ đọc từng thành viên, kể cả sau khi lộ trình đóng, và báo số ảnh bị ẩn', async () => {
    const get = gaLap({
      tienDo: (p) =>
        p.hoc_vien_id === 'hv2'
          ? { ...TRONG, so_anh_an: 0 }
          : { ...TIEN_DO, anh: [TIEN_DO.anh[1]!], so_anh_an: 1 },
    });
    await moPt03('Tiến độ');

    expect(get).toHaveBeenCalledWith('/lo-trinh/lt/tien-do', { params: { hoc_vien_id: 'hv' } });
    expect(screen.queryByRole('radio', { name: 'Tiến độ của Gia Phúc' })).toBeNull();
    expect(screen.getByLabelText('Ảnh cơ thể tuần 3')).toBeTruthy();
    expect(screen.getByText('1 ảnh để chế độ Chỉ mình tôi nên không hiện ở đây.')).toBeTruthy();

    await fireEvent.press(screen.getByRole('radio', { name: 'Tiến độ của Mai Anh' }));
    await cho();
    expect(get).toHaveBeenCalledWith('/lo-trinh/lt/tien-do', { params: { hoc_vien_id: 'hv2' } });
    expect(screen.getByText('Chưa có số liệu tiến độ.')).toBeTruthy();
    expect(screen.queryByText(/nên không hiện ở đây/)).toBeNull();
  });

  test('lộ trình tự tạo không có ai để nhắn nên không có nút "Nhắn tin" (H-02)', async () => {
    gaLap({});
    await veMan(<ChiTietLoTrinhHocVienScreen id="lt" />);
    await cho();
    expect(screen.getByLabelText('Nhắn tin')).toBeTruthy();
    await screen.unmount();

    gaLap({ chiTiet: { ...DANG_CHAY, loai_lo_trinh: 'don', tu_tao: true } });
    await veMan(<ChiTietLoTrinhHocVienScreen id="lt" />);
    await cho();
    expect(screen.getByLabelText('Chỉnh sửa kế hoạch')).toBeTruthy();
    expect(screen.queryByLabelText('Nhắn tin')).toBeNull();
  });

  test('tab Hôm nay có khối check-in gần đây gồm các bản đã đánh giá', async () => {
    const get = gaLap({ history: () => lichSu([dong({ trang_thai: 'can_dieu_chinh' })]) });
    await veMan(<ChiTietLoTrinhHocVienScreen id="lt" />);
    await cho();

    expect(get).toHaveBeenCalledWith('/lo-trinh/lt/lich-su-check-in', {
      params: { trang_thai: 'da_danh_gia', page: 1, page_size: 20 },
    });
    expect(screen.getByText('Check-in gần đây')).toBeTruthy();
    expect(screen.getByText('Cần bổ sung')).toBeTruthy();
  });
});

describe('thẻ PT-01', () => {
  const the = (tiepTheo: { ngay: string; qua_han: boolean; tieu_de?: string }) =>
    thanhTheQuanLy({
      id: 'lt',
      ten_lo_trinh: 'Tăng cơ 8 tuần',
      loai_lo_trinh: 'don',
      trang_thai: 'dang_hoat_dong',
      tu_tao: false,
      ngay_bat_dau: homNayVietNam(),
      ngay_ket_thuc: congNgay(homNayVietNam(), 55),
      so_tuan: 8,
      tien_do: 0,
      ly_do_dong: null,
      thanh_vien: [],
      so_check_in_cho_duyet: 0,
      nhiem_vu_tiep_theo: { loai: 'buoi_tap', tieu_de: 'Upper A', gio: '17:30', ...tiepTheo },
    });

  test('hiện nhiệm vụ tiếp theo', async () => {
    await veMan(
      <TheLoTrinhQuanLy
        loTrinh={the({ ngay: homNayVietNam(), qua_han: false })}
        homNay={new Date()}
      />,
    );

    expect(screen.getByText('Nhiệm vụ tiếp theo:')).toBeTruthy();
    expect(screen.getByText('Buổi tập Upper A (hôm nay, 17:30)')).toBeTruthy();
  });

  test('buổi tập quá hạn, tên mặc định hay tên riêng đều ghi chữ "buổi tập" một lần (H-01)', () => {
    const chiTiet = (tieu_de: string) =>
      the({ ngay: homNayVietNam(), qua_han: true, tieu_de }).nhiemVuTiepTheo?.chiTiet;

    expect(chiTiet('Buổi tập')).toBe('Check-in buổi tập (hôm nay, 17:30)');
    expect(chiTiet('Upper A')).toBe('Check-in buổi tập Upper A (hôm nay, 17:30)');
  });

  test('"Còn n ngày" tính theo ngày Việt Nam của thời điểm hiện tại, không theo múi giờ máy', async () => {
    // 01:30 ngày 03/12 giờ Việt Nam, nhưng vẫn là 02/12 theo UTC.
    const luc = new Date('2026-12-02T18:30:00Z');
    await veMan(
      <TheLoTrinhQuanLy
        loTrinh={{ ...the({ ngay: homNayVietNam(), qua_han: false }), ngayKetThuc: '2026-12-05' }}
        homNay={luc}
      />,
    );

    expect(screen.getByText('Còn 2 ngày')).toBeTruthy();
  });

  test.each([
    [-1, 'hôm qua'],
    [-3, ngayNganGon(congNgay(homNayVietNam(), -3))],
  ])('cảnh báo quá hạn, lệch %i ngày', async (lech, chu) => {
    await veMan(
      <TheLoTrinhQuanLy
        loTrinh={the({ ngay: congNgay(homNayVietNam(), lech), qua_han: true })}
        homNay={new Date()}
      />,
    );

    expect(screen.getByText('Đã quá hạn:')).toBeTruthy();
    expect(screen.getByText(`Check-in buổi tập Upper A (${chu}, 17:30)`)).toBeTruthy();
  });
});
