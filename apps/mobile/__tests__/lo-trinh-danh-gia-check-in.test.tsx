import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { onlineManager } from '@tanstack/react-query';
import { ApiError } from '@/core/api/api-error';
import { getMobClient } from '@/core/api/mobile-client';
import type { CheckInDto } from '@/features/lo-trinh/api/lo-trinh-api';
import { xoaToastQuanLy } from '@/features/lo-trinh/data/danh-gia-check-in-store';
import { DanhGiaCheckInScreen } from '@/features/lo-trinh/screens/danh-gia-check-in-screen';
import { checkInGia, choTai, gaLapCheckIn, veMan } from '../test-helpers/gia-lap-check-in';

// Animation chạy trên luồng UI của native; trong test dùng bản giả để giá trị đổi ngay (xem reanimated-mock.js).
// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  useRouter: () => ({ push: jest.fn(), back: mockBack, canGoBack: () => true }),
}));

beforeEach(() => {
  jest.useFakeTimers();
  xoaToastQuanLy();
  mockBack.mockClear();
});
afterEach(() => jest.useRealTimers());

const choDuyet = (phan: Partial<CheckInDto> = {}) =>
  checkInGia({ duoc_danh_gia: true, sua_duoc: false, ...phan });

const DANH_GIA = { ten_nguoi_danh_gia: 'PT Đức Anh', ngay_danh_gia: new Date().toISOString() };

const moDanhGia = () => veMan(<DanhGiaCheckInScreen checkInId="ci" />);

async function bam(nhan: string) {
  await fireEvent.press(screen.getByLabelText(nhan));
  await choTai();
}

describe('PT-04 check-in chờ duyệt', () => {
  test('bữa ăn: kế hoạch lúc check-in, người gửi, kết quả, ảnh, ghi chú và ba nút', async () => {
    gaLapCheckIn(
      choDuyet({
        ghi_chu: 'Em có thêm 1 quả trứng.',
        anh: [
          { tep_tin_id: 'a1', url: 'https://anh/1' },
          { tep_tin_id: 'a2', url: 'https://anh/2' },
        ],
      }),
    );
    await moDanhGia();
    expect(screen.getByText('Đánh giá check-in')).toBeTruthy();
    expect(screen.getByText('Minh Quân • Tăng cơ 8 tuần')).toBeTruthy();
    expect(screen.getByText('Khoai lang, cá hồi')).toBeTruthy();
    expect(screen.getByText('Đã ăn')).toBeTruthy();
    expect(screen.getAllByLabelText('Ảnh bữa ăn học viên gửi')).toHaveLength(2);
    expect(screen.getByText('Em có thêm 1 quả trứng.')).toBeTruthy();
    expect(screen.getByLabelText('Nhận xét của PT')).toBeTruthy();
    expect(screen.getByLabelText('Duyệt')).toBeTruthy();
    expect(screen.getByLabelText('Yêu cầu bổ sung')).toBeTruthy();
    expect(screen.getByLabelText('Nhắn tin học viên')).toBeTruthy();
  });

  test('buổi tập: kết quả và số bài đã tick', async () => {
    gaLapCheckIn(
      choDuyet({ loai: 'buoi_tap', ket_qua: 'tap_mot_phan', bai_tap_xong_ids: ['bt-1'] }),
    );
    await moDanhGia();
    expect(screen.getByText('Tập một phần')).toBeTruthy();
    expect(screen.getByText(/Đã hoàn thành 1\/2 bài/)).toBeTruthy();
    expect(screen.getByText('Học viên không gửi ảnh nào.')).toBeTruthy();
  });

  test('Duyệt không cần nhận xét: gửi đúng phiên bản đang xem rồi quay về', async () => {
    const { post } = gaLapCheckIn(choDuyet({ phien_ban: 3 }));
    await moDanhGia();
    await bam('Duyệt');
    expect(post).toHaveBeenCalledWith('/check-in/ci/danh-gia', {
      trang_thai: 'dat',
      phien_ban: 3,
      nhan_xet: '',
    });
    expect(mockBack).toHaveBeenCalled();
  });

  test('đang viết nhận xét mà quay lại thì hỏi; gửi xong thì không hỏi', async () => {
    const hoi = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    gaLapCheckIn(choDuyet());
    await moDanhGia();
    await fireEvent.press(screen.getByLabelText('Quay lại'));
    expect(hoi).not.toHaveBeenCalled();
    expect(mockBack).toHaveBeenCalledTimes(1);

    await fireEvent.changeText(screen.getByLabelText('Nhận xét của PT'), 'Tốt lắm');
    await fireEvent.press(screen.getByLabelText('Quay lại'));
    expect(hoi).toHaveBeenCalledTimes(1);
    expect(mockBack).toHaveBeenCalledTimes(1);

    await bam('Duyệt');
    expect(hoi).toHaveBeenCalledTimes(1);
    expect(mockBack).toHaveBeenCalledTimes(2);
    hoi.mockRestore();
  });

  test('Yêu cầu bổ sung bắt buộc có nhận xét', async () => {
    const { post } = gaLapCheckIn(choDuyet());
    await moDanhGia();
    await bam('Yêu cầu bổ sung');
    expect(screen.getByText('Vui lòng nhập nội dung cần học viên bổ sung.')).toBeTruthy();
    expect(post).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Nhận xét của PT'), ' Chụp rõ hơn nhé ');
    expect(screen.queryByText('Vui lòng nhập nội dung cần học viên bổ sung.')).toBeNull();
    await bam('Yêu cầu bổ sung');
    expect(post).toHaveBeenCalledWith('/check-in/ci/danh-gia', {
      trang_thai: 'can_dieu_chinh',
      phien_ban: 1,
      nhan_xet: 'Chụp rõ hơn nhé',
    });
    expect(mockBack).toHaveBeenCalled();
  });

  test('học viên vừa sửa: báo, tải bản mới, bấm lại thì gửi phiên bản mới', async () => {
    const { post } = gaLapCheckIn(choDuyet({ ghi_chu: 'Bản cũ' }));
    await moDanhGia();
    const cau = 'Học viên vừa sửa check-in này. Hãy xem lại nội dung mới rồi đánh giá.';
    post.mockRejectedValueOnce(new ApiError(cau, 422, 'CHECK_IN_CHANGED'));
    jest
      .spyOn(getMobClient(), 'get')
      .mockResolvedValue({ data: choDuyet({ phien_ban: 2, ghi_chu: 'Bản mới' }) });

    await bam('Duyệt');
    expect(screen.getByText(cau)).toBeTruthy();
    expect(screen.getByText('Bản mới')).toBeTruthy();
    expect(mockBack).not.toHaveBeenCalled();

    await bam('Duyệt');
    expect(post).toHaveBeenLastCalledWith(
      '/check-in/ci/danh-gia',
      expect.objectContaining({ phien_ban: 2 }),
    );
    expect(mockBack).toHaveBeenCalled();
  });

  test('bản mới về ngầm lúc đang xem thì vẫn gửi phiên bản PT đã mở xem', async () => {
    const { post } = gaLapCheckIn(choDuyet());
    await moDanhGia();
    jest.spyOn(getMobClient(), 'get').mockResolvedValue({ data: choDuyet({ phien_ban: 2 }) });
    // Quá hạn dữ liệu rồi có mạng lại: query tải ngầm.
    await act(async () => {
      await jest.advanceTimersByTimeAsync(60_000);
      onlineManager.setOnline(false);
      onlineManager.setOnline(true);
    });
    await choTai();

    await bam('Duyệt');
    expect(post).toHaveBeenCalledWith(
      '/check-in/ci/danh-gia',
      expect.objectContaining({ phien_ban: 1 }),
    );
  });

  test('đã được đánh giá ở chỗ khác: báo và chuyển sang chỉ xem', async () => {
    const { post } = gaLapCheckIn(choDuyet());
    await moDanhGia();
    post.mockRejectedValueOnce(
      new ApiError('Check-in này đã được đánh giá.', 422, 'CHECK_IN_REVIEWED'),
    );
    jest.spyOn(getMobClient(), 'get').mockResolvedValue({
      data: checkInGia({ trang_thai: 'dat', danh_gia: { ...DANH_GIA, nhan_xet: 'Ổn' } }),
    });

    await bam('Duyệt');
    expect(screen.getByText('Check-in này đã được đánh giá.')).toBeTruthy();
    expect(screen.queryByLabelText('Duyệt')).toBeNull();
    expect(mockBack).not.toHaveBeenCalled();
  });
});

describe('PT-04 chỉ xem', () => {
  test('đã duyệt: hiện nhận xét, không còn nút đánh giá', async () => {
    gaLapCheckIn(
      checkInGia({ trang_thai: 'dat', danh_gia: { ...DANH_GIA, nhan_xet: 'Khẩu phần ổn.' } }),
    );
    await moDanhGia();
    expect(screen.getByText('Chi tiết check-in')).toBeTruthy();
    expect(screen.getByText('Khẩu phần ổn.')).toBeTruthy();
    expect(
      screen.getByText('Check-in này đã được duyệt. Học viên không sửa được nữa.'),
    ).toBeTruthy();
    expect(screen.queryByLabelText('Duyệt')).toBeNull();
  });

  test('cần bổ sung: báo đang chờ học viên', async () => {
    gaLapCheckIn(
      checkInGia({ trang_thai: 'can_dieu_chinh', danh_gia: { ...DANH_GIA, nhan_xet: 'Thêm ảnh' } }),
    );
    await moDanhGia();
    expect(screen.getByText('Yêu cầu bổ sung đã gửi')).toBeTruthy();
    expect(screen.getByText(/Đang chờ học viên bổ sung/)).toBeTruthy();
    expect(screen.queryByLabelText('Duyệt')).toBeNull();
  });

  test('lộ trình đã đóng thì chỉ xem dù check-in còn chờ duyệt', async () => {
    gaLapCheckIn(checkInGia({ lo_trinh_da_dong: true }));
    await moDanhGia();
    expect(screen.getByText('Lộ trình đã đóng nên chỉ xem được.')).toBeTruthy();
    expect(screen.getByText('Chờ duyệt')).toBeTruthy();
    expect(screen.queryByLabelText('Duyệt')).toBeNull();
  });

  test.each([
    ['bữa ăn', { loai: 'bua_an' as const }],
    ['buổi tập', { loai: 'buoi_tap' as const, ket_qua: 'da_tap' as const }],
  ])('lộ trình tự tạo, %s: xưng "bạn", không nhắc học viên hay PT', async (_ten, phan) => {
    gaLapCheckIn(checkInGia({ tu_tao: true, trang_thai: 'dat', ...phan }));
    await moDanhGia();

    expect(screen.getByText('Kết quả bạn đã báo')).toBeTruthy();
    expect(screen.getByText('Ghi chú của bạn')).toBeTruthy();
    expect(screen.queryByText(/[Hh]ọc viên/)).toBeNull();
    expect(screen.queryByText(/PT/)).toBeNull();
    expect(screen.queryByText(/duyệt/)).toBeNull();
    expect(screen.queryByLabelText('Nhắn tin học viên')).toBeNull();
  });

  test('không tìm thấy check-in thì báo', async () => {
    gaLapCheckIn();
    await moDanhGia();
    expect(screen.getByText('Không tìm thấy check-in.')).toBeTruthy();
  });
});
