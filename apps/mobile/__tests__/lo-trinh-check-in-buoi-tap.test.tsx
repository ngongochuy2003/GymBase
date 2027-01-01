import { fireEvent, screen } from '@testing-library/react-native';
import { CheckInBuoiTapScreen } from '@/features/lo-trinh/screens/check-in-buoi-tap-screen';
import { ChiTietCheckInBuoiTapScreen } from '@/features/lo-trinh/screens/chi-tiet-check-in-buoi-tap-screen';
import { bamDoi } from '../test-helpers/bam-doi';
import { checkInGia, choTai, gaLapCheckIn, veMan } from '../test-helpers/gia-lap-check-in';

// Animation chạy trên luồng UI của native; trong test dùng bản giả (xem reanimated-mock.js).
// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));

const mockPush = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  // Màn luôn được coi là đang mở.
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  useRouter: () => ({ push: mockPush, back: mockBack, canGoBack: () => true }),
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
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

async function bam(nhan: string) {
  await fireEvent.press(screen.getByLabelText(nhan));
  await choTai();
}

describe('CheckInBuoiTapScreen (HV-06)', () => {
  const veForm = () => veMan(<CheckInBuoiTapScreen loTrinhId="lt" nhiemVuId="tap" />);
  const bai = () => screen.getByRole('checkbox', { name: 'Bench Press 4 set × 8 rep' });

  test('hiện thông tin buổi, bài tập và mặc định chọn "Đã tập"', async () => {
    gaLapCheckIn();
    await veForm();
    expect(screen.getByText('Lộ trình: Tăng cơ 8 tuần')).toBeTruthy();
    expect(screen.getByText('Upper A')).toBeTruthy();
    expect(screen.getByText('60 phút')).toBeTruthy();
    expect(screen.getByText('4 set × 8 rep')).toBeTruthy();
    // Bài không ghi số lần thì chỉ hiện số set.
    expect(screen.getByText('3 set')).toBeTruthy();
    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
    expect(screen.getByRole('radio', { name: 'Đã tập' }).props.accessibilityState.checked).toBe(
      true,
    );
  });

  test('gửi các bài đã tick, ghi chú và một ảnh', async () => {
    mockLaunchLibrary.mockResolvedValue({ canceled: false, assets: [{ uri: 'tap.jpg' }] });
    const { post } = gaLapCheckIn();
    await veForm();
    await fireEvent.press(bai());
    await fireEvent.press(screen.getByRole('radio', { name: 'Tập một phần' }));
    await fireEvent.changeText(screen.getByLabelText('Ghi chú gửi PT'), 'Cảm giác ổn.');
    await bam('Chọn từ thư viện');
    // Đủ 1 ảnh thì hai ô thêm ảnh biến mất.
    expect(screen.getByText('Đã thêm 1/1 ảnh')).toBeTruthy();
    expect(screen.queryByLabelText('Chụp ảnh')).toBeNull();
    await bam('Hoàn thành buổi tập');

    expect(post).toHaveBeenCalledWith('/lo-trinh/lt/check-in', {
      lich_nhiem_vu_id: 'tap',
      ket_qua: 'tap_mot_phan',
      ghi_chu: 'Cảm giác ổn.',
      anh_tep_tin_ids: ['file-tap.jpg'],
      bai_tap_xong_ids: ['bt-1'],
    });
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test('bấm đôi nút gửi: chỉ gửi một lần, báo thành công và thoát', async () => {
    const { post } = gaLapCheckIn();
    await veForm();
    const nut = screen.getByLabelText('Hoàn thành buổi tập');
    await bamDoi(nut);
    await choTai();

    expect(post).toHaveBeenCalledTimes(1);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test('gửi lỗi thì bấm gửi lại được', async () => {
    const { post } = gaLapCheckIn();
    await veForm();
    post.mockRejectedValueOnce(new Error('mạng'));
    await bam('Hoàn thành buổi tập');
    await bam('Hoàn thành buổi tập');
    expect(post).toHaveBeenCalledTimes(2);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test('chọn Nghỉ tập thì không tính bài nào dù đã tick', async () => {
    const { post } = gaLapCheckIn();
    await veForm();
    await fireEvent.press(bai());
    await fireEvent.press(screen.getByRole('radio', { name: 'Nghỉ tập' }));
    await bam('Hoàn thành buổi tập');
    expect(post).toHaveBeenCalledWith(
      '/lo-trinh/lt/check-in',
      expect.objectContaining({ ket_qua: 'nghi_tap', bai_tap_xong_ids: [] }),
    );
  });

  test('sửa: tick sẵn bài đã gửi và gửi lại', async () => {
    const { put } = gaLapCheckIn(
      checkInGia({ loai: 'buoi_tap', ket_qua: 'tap_mot_phan', bai_tap_xong_ids: ['bt-1'] }),
    );
    await veMan(<CheckInBuoiTapScreen checkInId="ci" />);
    expect(screen.getByText('Sửa check-in buổi tập')).toBeTruthy();
    expect(bai().props.accessibilityState.checked).toBe(true);
    await bam('Gửi lại cho PT');
    expect(put).toHaveBeenCalledWith(
      '/check-in/ci',
      expect.objectContaining({ ket_qua: 'tap_mot_phan', bai_tap_xong_ids: ['bt-1'] }),
    );
  });

  test('lộ trình tự tạo: ghi chú và nút lưu không nhắc PT', async () => {
    gaLapCheckIn(checkInGia({ loai: 'buoi_tap', tu_tao: true }), true);
    await veMan(<CheckInBuoiTapScreen checkInId="ci" />);
    expect(screen.queryByText(/PT/)).toBeNull();
    expect(screen.getByLabelText('Ghi chú')).toBeTruthy();
    expect(screen.getByLabelText('Lưu thay đổi')).toBeTruthy();
  });

  test('buổi tập không có trong kế hoạch thì báo không tìm thấy', async () => {
    gaLapCheckIn();
    await veMan(<CheckInBuoiTapScreen loTrinhId="lt" nhiemVuId="khong-co" />);
    expect(screen.getByText('Không tìm thấy buổi tập cần check-in.')).toBeTruthy();
  });
});

describe('ChiTietCheckInBuoiTapScreen (HV-05)', () => {
  const ve = () => veMan(<ChiTietCheckInBuoiTapScreen checkInId="ci" />);

  test('nghỉ tập chờ duyệt: kết quả, số bài và nút chỉnh sửa', async () => {
    gaLapCheckIn(
      checkInGia({ loai: 'buoi_tap', ket_qua: 'nghi_tap', ghi_chu: 'Đau vai nên nghỉ.' }),
    );
    await ve();
    expect(screen.getByText('Nghỉ tập')).toBeTruthy();
    expect(screen.getByText('Đang chờ PT duyệt')).toBeTruthy();
    expect(screen.getByText('Bài tập hôm nay')).toBeTruthy();
    expect(screen.getByText('Đã hoàn thành 0/2 bài')).toBeTruthy();
    expect(screen.getByText('Đau vai nên nghỉ.')).toBeTruthy();
    await bam('Chỉnh sửa check-in');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/check-in-buoi-tap',
      params: { checkInId: 'ci' },
    });
  });

  test('check-in ngày cũ đã duyệt: ghi "Bài tập", ẩn nút chỉnh sửa', async () => {
    gaLapCheckIn(
      checkInGia({
        loai: 'buoi_tap',
        ngay: '2020-01-01',
        trang_thai: 'dat',
        sua_duoc: false,
        bai_tap_xong_ids: ['bt-1', 'bt-2'],
      }),
    );
    await ve();
    expect(screen.getByText('Buổi tập đã được duyệt')).toBeTruthy();
    expect(screen.getByText('Bài tập')).toBeTruthy();
    expect(screen.getByText('Đã hoàn thành 2/2 bài')).toBeTruthy();
    expect(screen.queryByLabelText('Chỉnh sửa check-in')).toBeNull();
  });

  test('không có check-in thì báo chưa có check-in', async () => {
    gaLapCheckIn();
    await ve();
    await choTai();
    expect(screen.getByText('Chưa có check-in cho buổi tập này.')).toBeTruthy();
  });
});
