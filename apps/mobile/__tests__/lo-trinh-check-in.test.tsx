import { Alert } from 'react-native';
import { fireEvent, screen } from '@testing-library/react-native';
import { ApiError } from '@/core/api/api-error';
import { KhoiHomNay } from '@/features/lo-trinh/components/khoi-hom-nay';
import { taoDuLieuMau } from '@/features/lo-trinh/data/seed';
import { CheckInBuaAnScreen } from '@/features/lo-trinh/screens/check-in-bua-an-screen';
import { ChiTietCheckInBuaAnScreen } from '@/features/lo-trinh/screens/chi-tiet-check-in-bua-an-screen';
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

const LO_TRINH = 'ct-1';

describe('nhiệm vụ hôm nay mở đúng màn check-in bữa ăn', () => {
  async function veKhoi() {
    const lo = taoDuLieuMau(new Date()).cuaToi[0];
    if (!lo) throw new Error('thiếu lộ trình mẫu');
    // Nhiệm vụ đã gửi có id check-in.
    const nhiemVu = lo.nhiemVuHomNay.map((nv) =>
      nv.trangThai === 'check_in_ngay' ? nv : { ...nv, checkInId: `ci-${nv.id}` },
    );
    await veMan(<KhoiHomNay loTrinhId={lo.id} nhiemVu={nhiemVu} homNay={new Date()} />);
  }

  test('bữa ăn "Check-in ngay" mở form check-in', async () => {
    await veKhoi();
    await fireEvent.press(screen.getByLabelText(/^Bữa tối – 19:00/));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/check-in-bua-an',
      params: { loTrinhId: LO_TRINH, nhiemVuId: 'nv-6' },
    });
  });

  test('bữa ăn đã hoàn thành hoặc không hoàn thành mở chi tiết check-in', async () => {
    await veKhoi();
    await fireEvent.press(screen.getByLabelText(/^Bữa sáng – 07:00/));
    await fireEvent.press(screen.getByLabelText(/^Bữa trưa – 12:00/));
    expect(mockPush).toHaveBeenNthCalledWith(1, {
      pathname: '/chi-tiet-check-in',
      params: { checkInId: 'ci-nv-1' },
    });
    expect(mockPush).toHaveBeenNthCalledWith(2, {
      pathname: '/chi-tiet-check-in',
      params: { checkInId: 'ci-nv-2' },
    });
  });

  test('buổi tập "Check-in ngay" mở form, buổi tập đã xong mở chi tiết', async () => {
    await veKhoi();
    await fireEvent.press(screen.getByLabelText(/^Buổi tập – 17:30/));
    await fireEvent.press(screen.getByLabelText(/^Buổi tập – 06:00/));
    expect(mockPush).toHaveBeenNthCalledWith(1, {
      pathname: '/check-in-buoi-tap',
      params: { loTrinhId: LO_TRINH, nhiemVuId: 'nv-3' },
    });
    expect(mockPush).toHaveBeenNthCalledWith(2, {
      pathname: '/chi-tiet-check-in-buoi-tap',
      params: { checkInId: 'ci-nv-7' },
    });
  });

  test('cân nặng và ảnh cơ thể "Ghi ngay" mở màn ghi, không qua duyệt', async () => {
    await veKhoi();
    expect(screen.getAllByText('Ghi ngay')).toHaveLength(2);
    await fireEvent.press(screen.getByLabelText(/^Cân nặng – Tuần 5/));
    await fireEvent.press(screen.getByLabelText(/^Ảnh cơ thể – Tuần 5/));
    expect(mockPush).toHaveBeenNthCalledWith(1, {
      pathname: '/ghi-can-nang',
      params: { loTrinhId: LO_TRINH, nhiemVuId: 'nv-4' },
    });
    expect(mockPush).toHaveBeenNthCalledWith(2, {
      pathname: '/ghi-anh-co-the',
      params: { loTrinhId: LO_TRINH, nhiemVuId: 'nv-5' },
    });
  });
});

describe('CheckInBuaAnScreen (HV-04)', () => {
  const veForm = () => veMan(<CheckInBuaAnScreen loTrinhId="lt" nhiemVuId="toi" />);

  test('hiện thông tin bữa theo kế hoạch của lộ trình', async () => {
    gaLapCheckIn();
    await veForm();
    expect(screen.getByText('Check-in bữa tối')).toBeTruthy();
    expect(screen.getByText('Lộ trình: Tăng cơ 8 tuần')).toBeTruthy();
    expect(screen.getByText('19:00')).toBeTruthy();
    expect(screen.getByText('~ 650 kcal')).toBeTruthy();
  });

  test('quay lại khi chưa nhập gì thì thoát luôn, không hỏi', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    gaLapCheckIn();
    await veForm();

    await bam('Quay lại');

    expect(alert).not.toHaveBeenCalled();
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test('quay lại khi đã nhập dở thì hỏi; chỉ "Bỏ thay đổi" mới thoát', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    gaLapCheckIn();
    await veForm();
    await fireEvent.press(screen.getByRole('radio', { name: 'Đã ăn' }));

    await bam('Quay lại');

    expect(alert).toHaveBeenCalledWith('Bỏ thay đổi?', expect.any(String), expect.any(Array));
    expect(mockBack).not.toHaveBeenCalled();
    const nut = (alert.mock.calls[0]?.[2] ?? []).find((n) => n.text === 'Bỏ thay đổi');
    nut?.onPress?.();
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test('gửi khi chưa chọn trạng thái thì báo lỗi và không gửi', async () => {
    const { post } = gaLapCheckIn();
    await veForm();
    await bam('Gửi PT đánh giá');
    expect(screen.getByText('Vui lòng chọn trạng thái bữa ăn.')).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });

  test('tải ảnh lên rồi gửi check-in và quay lại', async () => {
    mockLaunchLibrary.mockResolvedValue({ canceled: false, assets: [{ uri: 'a.jpg' }] });
    const { post } = gaLapCheckIn();
    await veForm();
    await fireEvent.press(screen.getByRole('radio', { name: 'Đã ăn' }));
    await bam('Chọn từ thư viện');
    await fireEvent.changeText(screen.getByLabelText('Ghi chú gửi PT'), ' Ăn đủ. ');
    await bam('Gửi PT đánh giá');

    expect(mockUpload).toHaveBeenCalledWith('a.jpg', 'check_in');
    expect(post).toHaveBeenCalledWith('/lo-trinh/lt/check-in', {
      lich_nhiem_vu_id: 'toi',
      ket_qua: 'da_an',
      ghi_chu: 'Ăn đủ.',
      anh_tep_tin_ids: ['file-a.jpg'],
      bai_tap_xong_ids: [],
    });
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test('server từ chối thì hiện lý do, ở lại form và gửi lại không tải ảnh trùng', async () => {
    mockLaunchLibrary.mockResolvedValue({ canceled: false, assets: [{ uri: 'a.jpg' }] });
    const { post } = gaLapCheckIn();
    post.mockRejectedValueOnce(
      new ApiError('Chưa tới hoặc đã qua khung check-in.', 422, 'CHECK_IN_OUT_OF_WINDOW'),
    );
    await veForm();
    await fireEvent.press(screen.getByRole('radio', { name: 'Bỏ bữa' }));
    await bam('Chọn từ thư viện');
    await bam('Gửi PT đánh giá');

    expect(screen.getByText('Chưa tới hoặc đã qua khung check-in.')).toBeTruthy();
    expect(mockBack).not.toHaveBeenCalled();

    await bam('Gửi PT đánh giá');
    expect(mockUpload).toHaveBeenCalledTimes(1);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test('sửa: điền sẵn dữ liệu đã gửi, giữ ảnh cũ không tải lại', async () => {
    const { put } = gaLapCheckIn(
      checkInGia({
        ket_qua: 'bo_bua',
        ghi_chu: 'Bận họp',
        anh: [{ tep_tin_id: 'cu', url: 'https://x/cu.jpg' }],
      }),
    );
    await veMan(<CheckInBuaAnScreen checkInId="ci" />);
    expect(screen.getByText('Sửa check-in bữa tối')).toBeTruthy();
    expect(screen.getByDisplayValue('Bận họp')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Bỏ bữa' }).props.accessibilityState.checked).toBe(
      true,
    );

    await bam('Gửi lại cho PT');

    expect(mockUpload).not.toHaveBeenCalled();
    expect(put).toHaveBeenCalledWith('/check-in/ci', {
      ket_qua: 'bo_bua',
      ghi_chu: 'Bận họp',
      anh_tep_tin_ids: ['cu'],
      bai_tap_xong_ids: [],
    });
  });

  test('sửa: URL ảnh đã ký đổi sau khi tải lại thì vẫn giữ đúng ảnh cũ', async () => {
    const anh = (url: string) => checkInGia({ anh: [{ tep_tin_id: 'cu', url }] });
    const { put } = gaLapCheckIn(anh('https://x/cu.jpg?chu-ky=1'));
    put.mockRejectedValueOnce(new ApiError('Không thể kết nối.', undefined, 'NETWORK'));
    await veMan(<CheckInBuaAnScreen checkInId="ci" />);
    // Lần gửi lỗi làm check-in được tải lại, server ký URL mới.
    gaLapCheckIn(anh('https://x/cu.jpg?chu-ky=2'));
    await bam('Gửi lại cho PT');
    await bam('Gửi lại cho PT');

    expect(mockUpload).not.toHaveBeenCalled();
    expect(put).toHaveBeenLastCalledWith(
      '/check-in/ci',
      expect.objectContaining({ anh_tep_tin_ids: ['cu'] }),
    );
  });

  test('lộ trình tự tạo không nhắc chờ PT phản hồi', async () => {
    gaLapCheckIn(undefined, true);
    await veForm();
    expect(screen.queryByText('PT sẽ xem và phản hồi')).toBeNull();
  });

  test('lộ trình tự tạo: ghi chú và nút gửi không nhắc PT', async () => {
    const { post } = gaLapCheckIn(undefined, true);
    await veForm();
    expect(screen.queryByText(/PT/)).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Ghi chú'), 'Ăn ít');
    await fireEvent.press(screen.getByRole('radio', { name: 'Đã ăn' }));
    await bam('Lưu check-in');
    expect(post).toHaveBeenCalledTimes(1);
  });

  test('sửa: URL ảnh được ký lại mà chưa đổi gì thì thoát không hỏi', async () => {
    const hoi = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const anh = (url: string) => checkInGia({ anh: [{ tep_tin_id: 'cu', url }] });
    const { put } = gaLapCheckIn(anh('https://x/cu.jpg?chu-ky=1'));
    put.mockRejectedValueOnce(new ApiError('Không thể kết nối.', undefined, 'NETWORK'));
    await veMan(<CheckInBuaAnScreen checkInId="ci" />);
    // Lần gửi lỗi làm check-in được tải lại, server ký URL mới.
    gaLapCheckIn(anh('https://x/cu.jpg?chu-ky=2'));
    await bam('Gửi lại cho PT');

    await bam('Quay lại');
    expect(hoi).not.toHaveBeenCalled();
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test('máy không đọc được ảnh đã chọn thì báo, không im lặng', async () => {
    mockLaunchLibrary.mockRejectedValueOnce(new Error('E_READ'));
    gaLapCheckIn();
    await veForm();
    await bam('Chọn từ thư viện');
    expect(
      await screen.findByText('Không lấy được tệp. Vui lòng thử lại hoặc chọn tệp khác.'),
    ).toBeTruthy();
  });

  test('chỉ thêm tối đa 3 ảnh và có thể xóa', async () => {
    mockLaunchLibrary.mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'a.jpg' }, { uri: 'b.jpg' }, { uri: 'c.jpg' }, { uri: 'd.jpg' }],
    });
    gaLapCheckIn();
    await veForm();
    await bam('Chọn từ thư viện');
    expect(screen.getByText('Đã thêm 3/3 ảnh')).toBeTruthy();
    expect(screen.getAllByLabelText('Ảnh bữa ăn đã thêm')).toHaveLength(3);
    await fireEvent.press(screen.getAllByLabelText('Xóa ảnh')[0] as never);
    expect(screen.getByText('Đã thêm 2/3 ảnh')).toBeTruthy();
    // Còn đúng một chỗ trống thì gom hai ô thêm ảnh thành một ô "Thêm ảnh".
    expect(screen.getByLabelText('Thêm ảnh')).toBeTruthy();
    expect(screen.queryByLabelText('Chụp ảnh')).toBeNull();
  });
});

describe('ChiTietCheckInBuaAnScreen (HV-05)', () => {
  const ve = () => veMan(<ChiTietCheckInBuaAnScreen checkInId="ci" />);
  const danhGia = {
    ten_nguoi_danh_gia: 'Trần Đức Anh',
    nhan_xet: 'Ổn nhé.',
    ngay_danh_gia: new Date().toISOString(),
  };

  test('đã duyệt: có đánh giá của PT, ẩn nút chỉnh sửa', async () => {
    gaLapCheckIn(checkInGia({ trang_thai: 'dat', sua_duoc: false, danh_gia: danhGia }));
    await ve();
    expect(screen.getByText('Bữa ăn đã được duyệt')).toBeTruthy();
    expect(screen.getByText(/Bạn đã ăn bữa này/)).toBeTruthy();
    expect(screen.getByText('Đánh giá từ PT')).toBeTruthy();
    expect(screen.getByText('Ổn nhé.')).toBeTruthy();
    expect(screen.queryByLabelText('Chỉnh sửa check-in')).toBeNull();
    expect(screen.getByText(/Muốn đổi, hãy nhắn PT/)).toBeTruthy();
  });

  test('đã duyệt mà PT không nhập nhận xét: hiện dòng báo thay vì bong bóng rỗng', async () => {
    gaLapCheckIn(
      checkInGia({ trang_thai: 'dat', sua_duoc: false, danh_gia: { ...danhGia, nhan_xet: null } }),
    );
    await ve();
    expect(screen.getByText('Đánh giá từ PT')).toBeTruthy();
    expect(screen.getByText('(PT không để lại nhận xét)')).toBeTruthy();
  });

  test('chờ duyệt: chưa có nhận xét, bấm chỉnh sửa mở form của đúng check-in', async () => {
    gaLapCheckIn(checkInGia({ ket_qua: 'bo_bua' }));
    await ve();
    expect(screen.getByText('Bỏ bữa')).toBeTruthy();
    expect(screen.getByText('Đang chờ PT duyệt')).toBeTruthy();
    expect(screen.getByText('Bạn không gửi ảnh nào.')).toBeTruthy();
    expect(screen.getByText('Bạn không ghi chú gì.')).toBeTruthy();
    expect(screen.queryByText('Đánh giá từ PT')).toBeNull();
    await bam('Chỉnh sửa check-in');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/check-in-bua-an',
      params: { checkInId: 'ci' },
    });
  });

  test('PT yêu cầu bổ sung: hiện yêu cầu và cho chỉnh sửa', async () => {
    gaLapCheckIn(checkInGia({ trang_thai: 'can_dieu_chinh', danh_gia: danhGia }));
    await ve();
    expect(screen.getByText('PT yêu cầu bổ sung')).toBeTruthy();
    expect(screen.getByText('Yêu cầu bổ sung từ PT')).toBeTruthy();
    expect(screen.getByLabelText('Chỉnh sửa check-in')).toBeTruthy();
  });

  test('lộ trình tự tạo: đã duyệt vẫn sửa được, không có "Nhắn PT"', async () => {
    gaLapCheckIn(checkInGia({ trang_thai: 'dat', tu_tao: true }));
    await ve();
    expect(screen.getByLabelText('Chỉnh sửa check-in')).toBeTruthy();
    expect(screen.queryByLabelText('Nhắn PT')).toBeNull();
    expect(screen.queryByText('Bữa ăn đã được duyệt')).toBeNull();
  });

  test('không có check-in thì báo chưa có check-in', async () => {
    gaLapCheckIn();
    await ve();
    await choTai();
    expect(screen.getByText('Chưa có check-in cho bữa ăn này.')).toBeTruthy();
  });
});
