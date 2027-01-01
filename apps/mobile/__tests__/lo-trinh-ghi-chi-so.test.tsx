import { fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { ApiError } from '@/core/api/api-error';
import { getMobClient } from '@/core/api/mobile-client';
import type { NhiemVuChiSoDto } from '@/features/lo-trinh/api/lo-trinh-api';
import { datLaiKhoCheckIn } from '@/features/lo-trinh/data/check-in-store';
import { GhiAnhCoTheScreen } from '@/features/lo-trinh/screens/ghi-anh-co-the-screen';
import { GhiCanNangScreen } from '@/features/lo-trinh/screens/ghi-can-nang-screen';
import { homNayVietNam } from '@/features/lo-trinh/utils/ngay';
import { chinhCanNang, docCanNang } from '@/features/lo-trinh/utils/tien-do';
import { choTai, veMan } from '../test-helpers/gia-lap-check-in';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  useRouter: () => ({ push: jest.fn(), back: mockBack, canGoBack: () => true }),
}));

jest.mock('@/core/auth/session', () => ({
  ...jest.requireActual('@/core/auth/session'),
  useSession: () => ({ status: 'authenticated', user: { id: 'toi', ho_ten: 'Trần Đức Anh' } }),
}));

const mockLaunchLibrary = jest.fn();
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true })),
  launchImageLibraryAsync: (...args: unknown[]) => mockLaunchLibrary(...args),
}));

const mockUpload = jest.fn(async (uri: string, _mucDich: string) => ({ file_id: `file-${uri}` }));
jest.mock('@/shared/file/file-uploader', () => ({
  uploadMultipartFile: (uri: string, mucDich: string) => mockUpload(uri, mucDich),
}));

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  datLaiKhoCheckIn();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

type LanGhi = NonNullable<NhiemVuChiSoDto['hom_nay']>;

function lanGhi(phan: Partial<LanGhi> = {}): LanGhi {
  return {
    id: 'cs',
    // 06:50 hôm nay theo giờ Việt Nam.
    ghi_luc: new Date(`${homNayVietNam()}T06:50:00+07:00`).toISOString(),
    tuan: 5,
    can_nang_kg: null,
    ghi_chu: null,
    anh: null,
    che_do_xem_anh: 'rieng_tu',
    ...phan,
  };
}

/** HTTP giả: một nhiệm vụ `nv` của lộ trình `lt`. */
function gaLapChiSo(phan: Partial<NhiemVuChiSoDto> = {}, canNangHoSo?: number) {
  const du: NhiemVuChiSoDto = {
    lich_nhiem_vu_id: 'nv',
    loai: 'can_nang',
    tieu_de: 'Cân nặng',
    ten_lo_trinh: 'Tăng cơ 8 tuần',
    tuan: 5,
    hom_nay: null,
    lan_truoc: null,
    can_nang_muc_tieu: null,
    ...phan,
  };
  jest.spyOn(getMobClient(), 'get').mockImplementation(async (url) => {
    if (url === '/lo-trinh/lt/chi-so/nv') return { data: du };
    if (url === '/ho-so/toi' && canNangHoSo !== undefined)
      return { data: { tai_khoan_id: 'toi', chi_so_co_the: { can_nang_kg: canNangHoSo } } };
    throw new ApiError('Không tìm thấy dữ liệu.', 404);
  });
  return jest.spyOn(getMobClient(), 'put').mockImplementation(async () => ({ data: { id: 'cs' } }));
}

async function bam(nhan: string) {
  await fireEvent.press(screen.getByLabelText(nhan));
  await choTai();
}

describe('tiện ích cân nặng', () => {
  test('docCanNang chấp nhận dấu phẩy hoặc chấm và chặn giá trị vô lý', () => {
    expect(docCanNang('66,8')).toBe(66.8);
    expect(docCanNang('66.84')).toBe(66.8);
    expect(docCanNang(' 70 ')).toBe(70);
    expect(docCanNang('')).toBeNull();
    expect(docCanNang('abc')).toBeNull();
    expect(docCanNang('19,9')).toBeNull();
    expect(docCanNang('301')).toBeNull();
  });

  test('chinhCanNang tăng giảm từng bước, kẹp trong khoảng và dùng số gốc khi chưa nhập được', () => {
    expect(chinhCanNang('66,5', 0.1, 60)).toBe('66,6');
    expect(chinhCanNang('66,5', -0.1, 60)).toBe('66,4');
    expect(chinhCanNang('', 0.1, 60)).toBe('60,1');
    expect(chinhCanNang('20', -0.1, 60)).toBe('20,0');
    expect(chinhCanNang('300', 0.1, 60)).toBe('300,0');
  });
});

describe('GhiCanNangScreen (HV-08a)', () => {
  const veForm = () => veMan(<GhiCanNangScreen loTrinhId="lt" nhiemVuId="nv" />);
  const oNhap = () => screen.getByLabelText('Cân nặng (kg)');

  test('điền sẵn lần cân trước, so sánh và nói còn bao nhiêu tới mục tiêu', async () => {
    gaLapChiSo({
      lan_truoc: lanGhi({ tuan: 4, can_nang_kg: 66.5 }),
      can_nang_muc_tieu: { bat_dau: 60, muc_tieu: 70 },
    });
    await veForm();

    expect(screen.getByText('Cân nặng – Tuần 5')).toBeTruthy();
    expect(screen.getByText('Lộ trình: Tăng cơ 8 tuần')).toBeTruthy();
    expect(oNhap().props.value).toBe('66,5');
    expect(screen.getByText('Không đổi so với lần cân trước (66,5 kg, Tuần 4)')).toBeTruthy();
    expect(screen.getByText('Còn 3,5 kg tới mục tiêu 70,0 kg')).toBeTruthy();
  });

  test('lần cân đầu lấy cân nặng ở hồ sơ', async () => {
    gaLapChiSo({}, 68.5);
    await veForm();
    expect(oNhap().props.value).toBe('68,5');
    await bam('Tăng 0,1 kg');
    expect(oNhap().props.value).toBe('68,6');
  });

  test('hồ sơ cũng chưa có cân nặng thì để trống, không bịa sẵn một số để lưu nhầm', async () => {
    const put = gaLapChiSo();
    await veForm();
    expect(oNhap().props.value).toBe('');
    await bam('Lưu cân nặng');
    expect(screen.getByText('Vui lòng nhập cân nặng từ 20 đến 300 kg.')).toBeTruthy();
    expect(put).not.toHaveBeenCalled();
    await bam('Tăng 0,1 kg');
    expect(oNhap().props.value).toBe('60,1');
  });

  test('đã sửa số mà quay lại thì hỏi; chưa đổi hoặc đã lưu thì không', async () => {
    const hoi = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    gaLapChiSo({}, 68.5);
    await veForm();
    await bam('Quay lại');
    expect(hoi).not.toHaveBeenCalled();
    expect(mockBack).toHaveBeenCalledTimes(1);

    await fireEvent.changeText(oNhap(), '69');
    await bam('Quay lại');
    expect(hoi).toHaveBeenCalledTimes(1);
    expect(mockBack).toHaveBeenCalledTimes(1);

    await bam('Lưu cân nặng');
    expect(hoi).toHaveBeenCalledTimes(1);
    expect(mockBack).toHaveBeenCalledTimes(2);
  });

  test('lưu xong thì số ở hồ sơ được tải lại', async () => {
    gaLapChiSo({}, 68.5);
    await veForm();
    const layHoSo = () =>
      jest.mocked(getMobClient().get).mock.calls.filter(([url]) => url === '/ho-so/toi').length;
    const truoc = layHoSo();
    await bam('Lưu cân nặng');
    expect(layHoSo()).toBeGreaterThan(truoc);
  });

  test('bấm + và − đổi 0,1 kg và cập nhật so sánh', async () => {
    gaLapChiSo({ lan_truoc: lanGhi({ tuan: 4, can_nang_kg: 66.5 }) });
    await veForm();
    await bam('Tăng 0,1 kg');
    expect(oNhap().props.value).toBe('66,6');
    expect(screen.getByText(/^Tăng 0,1 kg so với lần cân trước/)).toBeTruthy();
    await bam('Giảm 0,1 kg');
    await bam('Giảm 0,1 kg');
    expect(oNhap().props.value).toBe('66,4');
    expect(screen.getByText(/^Giảm 0,1 kg so với lần cân trước/)).toBeTruthy();
  });

  test('gõ vượt mục tiêu thì báo đã đạt, ký tự lạ bị bỏ qua', async () => {
    gaLapChiSo({ can_nang_muc_tieu: { bat_dau: 60, muc_tieu: 70 } });
    await veForm();
    await fireEvent.changeText(oNhap(), '71');
    expect(screen.getByText('Bạn đã đạt mục tiêu 70,0 kg')).toBeTruthy();
    await fireEvent.changeText(oNhap(), '7a');
    expect(oNhap().props.value).toBe('71');
  });

  test('xóa ảnh đã ghi rồi cập nhật thì gửi không kèm ảnh', async () => {
    const put = gaLapChiSo({
      hom_nay: lanGhi({
        can_nang_kg: 66.8,
        anh: { tep_tin_id: 'tep-cu', url: 'https://x/cu.jpg' },
      }),
    });
    await veForm();
    await bam('Xóa ảnh');
    expect(screen.getByText('Đã thêm 0/1 ảnh')).toBeTruthy();
    await bam('Cập nhật cân nặng');

    expect(put).toHaveBeenCalledWith('/lo-trinh/lt/chi-so/nv', { can_nang_kg: 66.8 });
  });

  test('lưu kèm ảnh thì tải ảnh tiến độ rồi gửi số đo và quay lại', async () => {
    const put = gaLapChiSo();
    mockLaunchLibrary.mockResolvedValue({ canceled: false, assets: [{ uri: 'can.jpg' }] });
    await veForm();
    expect(screen.getByText('Đây là lần cân đầu tiên của lộ trình.')).toBeTruthy();

    await fireEvent.changeText(oNhap(), '63,4');
    await bam('Chọn từ thư viện');
    await bam('Lưu cân nặng');

    expect(mockUpload).toHaveBeenCalledWith('can.jpg', 'progress');
    expect(put).toHaveBeenCalledWith('/lo-trinh/lt/chi-so/nv', {
      can_nang_kg: 63.4,
      anh_tep_tin_id: 'file-can.jpg',
      che_do_xem_anh: 'rieng_tu',
    });
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test('chỉ hỏi ai xem được khi có ảnh; mặc định chỉ mình tôi, chọn cho PT xem thì gửi kèm', async () => {
    const put = gaLapChiSo();
    mockLaunchLibrary.mockResolvedValue({ canceled: false, assets: [{ uri: 'can.jpg' }] });
    await veForm();
    expect(screen.queryByRole('radio', { name: 'Cho PT xem' })).toBeNull();

    await fireEvent.changeText(oNhap(), '60');
    await bam('Chọn từ thư viện');
    const dangChon = (ten: string) =>
      screen.getByRole('radio', { name: ten }).props.accessibilityState.checked;
    expect(dangChon('Chỉ mình tôi')).toBe(true);
    await fireEvent.press(screen.getByRole('radio', { name: 'Cho PT xem' }));
    await bam('Lưu cân nặng');

    expect(put).toHaveBeenCalledWith('/lo-trinh/lt/chi-so/nv', {
      can_nang_kg: 60,
      anh_tep_tin_id: 'file-can.jpg',
      che_do_xem_anh: 'cho_pt',
    });
  });

  test('đã ghi hôm nay thì mở lại với số đã ghi và giữ ảnh cũ', async () => {
    const put = gaLapChiSo({
      hom_nay: lanGhi({
        can_nang_kg: 66.8,
        anh: { tep_tin_id: 'tep-cu', url: 'https://x/cu.jpg' },
      }),
    });
    await veForm();
    expect(screen.getByText('Đã ghi lúc 06:50')).toBeTruthy();
    expect(oNhap().props.value).toBe('66,8');
    expect(screen.getByLabelText('Ảnh cân nặng đã thêm')).toBeTruthy();

    await bam('Cập nhật cân nặng');

    expect(mockUpload).not.toHaveBeenCalled();
    expect(put).toHaveBeenCalledWith('/lo-trinh/lt/chi-so/nv', {
      can_nang_kg: 66.8,
      anh_tep_tin_id: 'tep-cu',
      che_do_xem_anh: 'rieng_tu',
    });
  });

  test('báo cân nặng cũng cập nhật hồ sơ và hiện theo chế độ công khai chỉ số', async () => {
    gaLapChiSo();
    await veForm();
    expect(screen.getByText(/cập nhật cân nặng ở hồ sơ.*công khai chỉ số/)).toBeTruthy();
  });

  test('lộ trình tự tạo: không hỏi cho PT xem ảnh, không nhắc PT', async () => {
    gaLapChiSo({
      tu_tao: true,
      hom_nay: lanGhi({
        can_nang_kg: 66.5,
        anh: { tep_tin_id: 'tep-cu', url: 'https://x/cu.jpg' },
      }),
    });
    await veMan(<GhiCanNangScreen loTrinhId="lt" nhiemVuId="nv" />);
    expect(screen.queryByRole('radio', { name: 'Cho PT xem' })).toBeNull();
    expect(screen.queryByText(/PT/)).toBeNull();
  });

  test('số ngoài khoảng thì báo lỗi, không gửi', async () => {
    const put = gaLapChiSo();
    await veForm();
    await fireEvent.changeText(oNhap(), '301');
    await bam('Lưu cân nặng');

    expect(screen.getByText('Vui lòng nhập cân nặng từ 20 đến 300 kg.')).toBeTruthy();
    expect(put).not.toHaveBeenCalled();
  });

  test('server từ chối thì hiện lỗi và ở lại màn', async () => {
    const put = gaLapChiSo();
    put.mockRejectedValue(new ApiError('Hôm nay không phải ngày đến hạn.', 422));
    await veForm();
    await fireEvent.changeText(oNhap(), '60');
    await bam('Lưu cân nặng');

    expect(screen.getByText('Hôm nay không phải ngày đến hạn.')).toBeTruthy();
    expect(mockBack).not.toHaveBeenCalled();
  });

  test('không có nhiệm vụ thì báo không tìm thấy', async () => {
    gaLapChiSo({ loai: 'anh_co_the' });
    await veForm();
    expect(screen.getByText('Không tìm thấy nhiệm vụ cân nặng.')).toBeTruthy();
  });
});

describe('GhiAnhCoTheScreen (HV-08b)', () => {
  const veForm = () => veMan(<GhiAnhCoTheScreen loTrinhId="lt" nhiemVuId="nv" />);
  const gaLap = (phan: Partial<NhiemVuChiSoDto> = {}) =>
    gaLapChiSo({ loai: 'anh_co_the', tieu_de: 'Ảnh cơ thể', ...phan });
  const dangChon = (ten: string) =>
    screen.getByRole('radio', { name: ten }).props.accessibilityState.checked;

  test('hiện ảnh mốc trước và mặc định chỉ mình tôi xem', async () => {
    gaLap({
      lan_truoc: lanGhi({ tuan: 3, anh: { tep_tin_id: 'tep-moc', url: 'https://x/moc.jpg' } }),
    });
    await veForm();

    expect(screen.getByText('Ảnh cơ thể – Tuần 5')).toBeTruthy();
    expect(screen.getByLabelText('Ảnh cơ thể tuần 3')).toBeTruthy();
    expect(dangChon('Chỉ mình tôi')).toBe(true);
    expect(dangChon('Cho PT xem')).toBe(false);
  });

  test('lộ trình tự tạo: không có lựa chọn cho PT xem, không nhắc PT', async () => {
    gaLap({ tu_tao: true });
    await veForm();
    expect(screen.queryByRole('radio', { name: 'Cho PT xem' })).toBeNull();
    expect(screen.queryByText(/PT/)).toBeNull();
  });

  test('chưa có ảnh thì báo lỗi; chọn ảnh, cho PT xem rồi lưu', async () => {
    const put = gaLap();
    mockLaunchLibrary.mockResolvedValue({ canceled: false, assets: [{ uri: 'co-the.jpg' }] });
    await veForm();
    await bam('Lưu ảnh cơ thể');
    expect(screen.getByText('Vui lòng chọn một ảnh cơ thể.')).toBeTruthy();
    expect(put).not.toHaveBeenCalled();

    await bam('Chọn từ thư viện');
    await fireEvent.changeText(screen.getByLabelText('Ghi chú ảnh cơ thể'), 'Sau khi ngủ dậy.');
    await fireEvent.press(screen.getByRole('radio', { name: 'Cho PT xem' }));
    await bam('Lưu ảnh cơ thể');

    expect(put).toHaveBeenCalledWith('/lo-trinh/lt/chi-so/nv', {
      anh_tep_tin_id: 'file-co-the.jpg',
      ghi_chu: 'Sau khi ngủ dậy.',
      che_do_xem_anh: 'cho_pt',
    });
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test.each([
    ['ghi chú', () => fireEvent.changeText(screen.getByLabelText('Ghi chú ảnh cơ thể'), 'Sáng')],
    ['chế độ xem', () => fireEvent.press(screen.getByRole('radio', { name: 'Cho PT xem' }))],
    ['ảnh', () => bam('Chọn từ thư viện')],
  ])('đã đổi %s mà quay lại thì hỏi trước', async (_ten, doi) => {
    const hoi = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockLaunchLibrary.mockResolvedValue({ canceled: false, assets: [{ uri: 'co-the.jpg' }] });
    gaLap();
    await veForm();
    await bam('Quay lại');
    expect(hoi).not.toHaveBeenCalled();
    expect(mockBack).toHaveBeenCalledTimes(1);

    await doi();
    await bam('Quay lại');
    expect(hoi).toHaveBeenCalledTimes(1);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test('đã ghi hôm nay thì mở lại để đổi chế độ xem của ảnh đã lưu', async () => {
    const put = gaLap({
      hom_nay: lanGhi({
        che_do_xem_anh: 'cho_pt',
        ghi_chu: 'Ảnh cũ.',
        anh: { tep_tin_id: 'tep-cu', url: 'https://x/cu.jpg' },
      }),
    });
    await veForm();
    expect(screen.getByText('Đã ghi lúc 06:50')).toBeTruthy();
    expect(dangChon('Cho PT xem')).toBe(true);
    expect(screen.getByLabelText('Ảnh cơ thể đã thêm')).toBeTruthy();
    expect(screen.getByLabelText('Ghi chú ảnh cơ thể').props.value).toBe('Ảnh cũ.');

    await fireEvent.press(screen.getByRole('radio', { name: 'Chỉ mình tôi' }));
    await bam('Cập nhật ảnh cơ thể');

    expect(mockUpload).not.toHaveBeenCalled();
    expect(put).toHaveBeenCalledWith('/lo-trinh/lt/chi-so/nv', {
      anh_tep_tin_id: 'tep-cu',
      ghi_chu: 'Ảnh cũ.',
      che_do_xem_anh: 'rieng_tu',
    });
  });
});
