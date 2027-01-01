import { act, fireEvent, screen } from '@testing-library/react-native';
import { ApiError } from '@/core/api/api-error';
import { getMobClient } from '@/core/api/mobile-client';
import type { CheckInChoDuyetDto } from '@/features/lo-trinh/api/lo-trinh-api';
import { xoaToastQuanLy } from '@/features/lo-trinh/data/danh-gia-check-in-store';
import { DuyetNhanhScreen } from '@/features/lo-trinh/screens/duyet-nhanh-screen';
import { gioVietNam } from '@/features/lo-trinh/utils/ngay';
import { choTai, veMan } from '../test-helpers/gia-lap-check-in';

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
  xoaToastQuanLy();
  mockPush.mockClear();
});
afterEach(() => jest.useRealTimers());

const muc = (id: string, phan: Partial<CheckInChoDuyetDto> = {}): CheckInChoDuyetDto => ({
  id,
  lo_trinh_id: 'lt',
  ten_lo_trinh: 'Tăng cơ 8 tuần',
  hoc_vien: { tai_khoan_id: 'hv', ten_hien_thi: 'Minh Quân', anh_dai_dien_url: null },
  loai: 'bua_an',
  tieu_de: `Bữa ${id}`,
  ngay: '2026-12-01',
  gui_luc: '2026-12-01T05:00:00Z',
  ket_qua: 'da_an',
  phien_ban: 1,
  ghi_chu: null,
  anh: [],
  ...phan,
});

/** Hàng chờ giả: `hang.trang` đổi được giữa test để giả việc server đã ghi hoặc học viên vừa sửa. */
function gaLapHang(...trang: CheckInChoDuyetDto[][]) {
  const hang = { trang };
  const get = jest.spyOn(getMobClient(), 'get').mockImplementation(async (url, cauHinh) => {
    if (url !== '/check-in/cho-duyet') throw new ApiError('Không tìm thấy dữ liệu.', 404);
    const page = (cauHinh?.params as { page: number }).page;
    const total = hang.trang.flat().length;
    return {
      data: {
        data: hang.trang[page - 1] ?? [],
        meta: { page, page_size: 20, total, total_page: hang.trang.length },
      },
    };
  });
  return { hang, get };
}

const moPt05 = (loTrinhId?: string) => veMan(<DuyetNhanhScreen loTrinhId={loTrinhId} />);

async function bam(nhan: string) {
  await fireEvent.press(screen.getByLabelText(nhan));
  await choTai();
}

describe('PT-05 hàng chờ duyệt thật', () => {
  test('mọi lộ trình: ảnh, ghi chú, kết quả, tải thêm và mở PT-04', async () => {
    const { get } = gaLapHang(
      [
        muc('sang', {
          ghi_chu: 'Ăn đủ',
          anh: [{ tep_tin_id: 'a1', url: 'https://anh.test/a1.jpg' }],
        }),
      ],
      [muc('toi', { loai: 'buoi_tap', tieu_de: 'Upper A', ket_qua: 'tap_mot_phan' })],
    );
    await moPt05();

    expect(get).toHaveBeenCalledWith('/check-in/cho-duyet', {
      params: { lo_trinh_id: undefined, page: 1, page_size: 20 },
    });
    expect(screen.getByText('2 check-in chờ duyệt')).toBeTruthy();
    expect(screen.getByText('Ăn đủ')).toBeTruthy();
    expect(screen.getByText('Đã ăn')).toBeTruthy();
    expect(screen.getByLabelText('Phóng to ảnh 1 của Bữa sang của Minh Quân')).toBeTruthy();

    await bam('Xem thêm check-in chờ duyệt');
    expect(screen.getByText('Tập một phần')).toBeTruthy();

    await bam('Xem chi tiết Upper A của Minh Quân');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/danh-gia-check-in',
      params: { loTrinhId: 'lt', checkInId: 'toi', tuDuyetNhanh: '1' },
    });
  });

  test('một lộ trình; tải lỗi thì báo và thử lại được', async () => {
    const get = jest.spyOn(getMobClient(), 'get').mockRejectedValue(new ApiError('Bận.', 429));
    await moPt05('lt');
    await choTai();
    expect(get).toHaveBeenCalledWith('/check-in/cho-duyet', {
      params: { lo_trinh_id: 'lt', page: 1, page_size: 20 },
    });
    expect(screen.getByText('Không tải được check-in chờ duyệt.')).toBeTruthy();
    expect(screen.queryByText('Không còn check-in nào chờ duyệt.')).toBeNull();

    gaLapHang([muc('sang')]);
    await bam('Thử tải lại check-in chờ duyệt');
    expect(screen.getByText(`Bữa sang • ${gioVietNam('2026-12-01T05:00:00Z')}`)).toBeTruthy();
  });
});

describe('PT-05 đánh giá từng thẻ', () => {
  test('duyệt gửi đúng phiên bản đang xem và thẻ biến mất', async () => {
    const { hang } = gaLapHang([muc('sang', { phien_ban: 3 })]);
    const post = jest.spyOn(getMobClient(), 'post').mockImplementation(async () => {
      hang.trang = [[]];
      return { data: {} };
    });
    await moPt05();

    await bam('Duyệt Bữa sang của Minh Quân');

    expect(post).toHaveBeenCalledWith('/check-in/sang/danh-gia', {
      trang_thai: 'dat',
      phien_ban: 3,
      nhan_xet: '',
    });
    expect(screen.getByText('Đã gửi đánh giá cho 1 check-in.')).toBeTruthy();
    expect(screen.getByText('Không còn check-in nào chờ duyệt.')).toBeTruthy();
  });

  test('cần bổ sung bắt buộc nhận xét', async () => {
    gaLapHang([muc('sang')]);
    const post = jest.spyOn(getMobClient(), 'post').mockResolvedValue({ data: {} });
    await moPt05();

    await bam('Cần bổ sung Bữa sang của Minh Quân');
    await bam('Gửi yêu cầu bổ sung Bữa sang của Minh Quân');
    expect(screen.getByText('Vui lòng nhập nội dung cần học viên bổ sung.')).toBeTruthy();
    expect(post).not.toHaveBeenCalled();

    await fireEvent.changeText(
      screen.getByLabelText('Nội dung cần bổ sung cho Bữa sang của Minh Quân'),
      ' Chụp rõ hơn ',
    );
    await bam('Gửi yêu cầu bổ sung Bữa sang của Minh Quân');
    expect(post).toHaveBeenCalledWith('/check-in/sang/danh-gia', {
      trang_thai: 'can_dieu_chinh',
      phien_ban: 1,
      nhan_xet: 'Chụp rõ hơn',
    });
  });

  test('học viên vừa sửa thì báo, tải bản mới, bấm lại mới gửi phiên bản mới', async () => {
    const { hang } = gaLapHang([muc('sang')]);
    const post = jest.spyOn(getMobClient(), 'post').mockImplementationOnce(async () => {
      hang.trang = [[muc('sang', { phien_ban: 2, ghi_chu: 'Đã sửa' })]];
      throw new ApiError('Học viên vừa sửa check-in này.', 422, 'CHECK_IN_CHANGED');
    });
    post.mockResolvedValue({ data: {} });
    await moPt05();

    await bam('Duyệt Bữa sang của Minh Quân');
    expect(screen.getByText('Học viên vừa sửa check-in này.')).toBeTruthy();
    expect(screen.getByText('Đã sửa')).toBeTruthy();

    await bam('Duyệt Bữa sang của Minh Quân');
    expect(post).toHaveBeenLastCalledWith('/check-in/sang/danh-gia', {
      trang_thai: 'dat',
      phien_ban: 2,
      nhan_xet: '',
    });
  });
});

describe('PT-05 duyệt nhiều', () => {
  const traLoi = (daDuyet: string[], boQua: { id: string; ly_do: string }[] = []) => ({
    data: { da_duyet: daDuyet, bo_qua: boQua },
  });

  test('Duyệt (n) khóa khi chưa chọn; gửi phiên bản lúc chọn và báo bản bị bỏ qua', async () => {
    const { hang } = gaLapHang([muc('sang'), muc('toi')]);
    const post = jest.spyOn(getMobClient(), 'post').mockImplementation(async () => {
      hang.trang = [[muc('toi', { phien_ban: 2 })]];
      return traLoi(['sang'], [{ id: 'toi', ly_do: 'CHECK_IN_CHANGED' }]);
    });
    await moPt05();
    expect(
      screen.getByLabelText('Duyệt 0 check-in đã chọn').props.accessibilityState.disabled,
    ).toBe(true);

    await bam('Chọn Bữa sang của Minh Quân');
    await bam('Chọn Bữa toi của Minh Quân');
    await bam('Duyệt 2 check-in đã chọn');
    expect(post).not.toHaveBeenCalled();
    await bam('Xác nhận duyệt');

    expect(post).toHaveBeenCalledWith('/check-in/duyet-nhieu', {
      cac_check_in: [
        { id: 'sang', phien_ban: 1 },
        { id: 'toi', phien_ban: 1 },
      ],
    });
    expect(
      screen.getByText(
        'Đã gửi đánh giá cho 1 check-in. 1 check-in học viên vừa sửa, chưa ghi. Hãy xem lại rồi đánh giá.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('1 check-in chờ duyệt')).toBeTruthy();
    expect(screen.getByLabelText('Duyệt 0 check-in đã chọn')).toBeTruthy();
  });

  test('bản được tải lại sau khi chọn thì vẫn gửi phiên bản lúc chọn', async () => {
    const { hang } = gaLapHang([muc('sang'), muc('toi')]);
    const post = jest.spyOn(getMobClient(), 'post').mockImplementation(async (url) => {
      if (url !== '/check-in/duyet-nhieu') {
        // Đánh giá một thẻ khác làm hàng chờ tải lại, lúc này bản đã chọn đã đổi.
        hang.trang = [[muc('sang', { phien_ban: 2 })]];
        return { data: {} };
      }
      return traLoi([], [{ id: 'sang', ly_do: 'CHECK_IN_CHANGED' }]);
    });
    await moPt05();

    await bam('Chọn Bữa sang của Minh Quân');
    await bam('Duyệt Bữa toi của Minh Quân');
    await bam('Duyệt 1 check-in đã chọn');
    await bam('Xác nhận duyệt');

    expect(post).toHaveBeenLastCalledWith('/check-in/duyet-nhieu', {
      cac_check_in: [{ id: 'sang', phien_ban: 1 }],
    });
  });

  test('Duyệt tất cả chỉ gửi các bản đang hiện theo bộ lọc', async () => {
    gaLapHang([muc('sang'), muc('tap', { loai: 'buoi_tap', ket_qua: 'da_tap' })]);
    const post = jest
      .spyOn(getMobClient(), 'post')
      .mockResolvedValue(traLoi([], [{ id: 'tap', ly_do: 'CHECK_IN_REVIEWED' }]));
    await moPt05();
    await fireEvent.press(screen.getByRole('radio', { name: 'Lọc loại Buổi tập' }));

    await bam('Duyệt tất cả 1 check-in');
    await bam('Xác nhận duyệt');

    expect(post).toHaveBeenCalledWith('/check-in/duyet-nhieu', {
      cac_check_in: [{ id: 'tap', phien_ban: 1 }],
    });
    expect(screen.getByText('1 check-in đã được đánh giá trước đó.')).toBeTruthy();
  });

  test('Duyệt tất cả phải xác nhận mới gọi API; hủy thì không gửi', async () => {
    gaLapHang([muc('sang')]);
    const post = jest.spyOn(getMobClient(), 'post').mockResolvedValue(traLoi(['sang']));
    await moPt05();

    await bam('Duyệt tất cả 1 check-in');
    expect(screen.getByText('Duyệt 1 check-in?')).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
    await bam('Hủy');
    expect(post).not.toHaveBeenCalled();

    await bam('Duyệt tất cả 1 check-in');
    await bam('Xác nhận duyệt');
    expect(post).toHaveBeenCalledTimes(1);
  });

  test('bản thuộc lộ trình vừa đóng thì báo chưa ghi', async () => {
    gaLapHang([muc('sang')]);
    jest
      .spyOn(getMobClient(), 'post')
      .mockResolvedValue(traLoi([], [{ id: 'sang', ly_do: 'ROADMAP_CLOSED' }]));
    await moPt05();

    await bam('Duyệt tất cả 1 check-in');
    await bam('Xác nhận duyệt');

    expect(screen.getByText('1 check-in thuộc lộ trình đã đóng, chưa ghi.')).toBeTruthy();
  });

  test('bản lặp giữa hai trang chỉ hiện và gửi một lần', async () => {
    gaLapHang([muc('sang'), muc('toi')], [muc('toi'), muc('khuya')]);
    const post = jest.spyOn(getMobClient(), 'post').mockResolvedValue(traLoi([]));
    await moPt05();
    await bam('Xem thêm check-in chờ duyệt');

    expect(screen.getAllByLabelText('Duyệt Bữa toi của Minh Quân')).toHaveLength(1);
    await bam('Duyệt tất cả 3 check-in');
    await bam('Xác nhận duyệt');

    expect(post).toHaveBeenCalledWith('/check-in/duyet-nhieu', {
      cac_check_in: ['sang', 'toi', 'khuya'].map((id) => ({ id, phien_ban: 1 })),
    });
  });

  const nhieuBan = (so: number) => Array.from({ length: so }, (_, i) => muc(`m${i}`));

  test('nhiều bản thì chia mỗi lần 20', async () => {
    gaLapHang(nhieuBan(45));
    const post = jest.spyOn(getMobClient(), 'post').mockResolvedValue(traLoi([]));
    await moPt05();

    await bam('Duyệt tất cả 45 check-in');
    await bam('Xác nhận duyệt');

    const soBan = post.mock.calls.map(
      (c) => (c[1] as { cac_check_in: unknown[] }).cac_check_in.length,
    );
    expect(soBan).toEqual([20, 20, 5]);
  });

  test('lỗi giữa chừng thì báo phần đã ghi và phần chưa rõ kết quả', async () => {
    gaLapHang(nhieuBan(21));
    jest
      .spyOn(getMobClient(), 'post')
      .mockResolvedValueOnce(traLoi(Array.from({ length: 20 }, (_, i) => `m${i}`)))
      .mockRejectedValueOnce(new ApiError('Mất kết nối.'));
    await moPt05();

    await bam('Duyệt tất cả 21 check-in');
    await bam('Xác nhận duyệt');

    expect(
      screen.getByText(
        'Đã gửi đánh giá cho 20 check-in. Mất kết nối. Chưa rõ kết quả của 1 check-in còn lại, hãy xem lại danh sách.',
      ),
    ).toBeTruthy();
  });

  test('Xem chi tiết báo cho PT-04 là mở từ đây', async () => {
    gaLapHang([muc('sang')]);
    await moPt05();
    await bam('Xem chi tiết Bữa sang của Minh Quân');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/danh-gia-check-in',
      params: { loTrinhId: 'lt', checkInId: 'sang', tuDuyetNhanh: '1' },
    });
  });
});

test('dải báo kết quả tự ẩn sau vài giây', async () => {
  const { hang } = gaLapHang([muc('a')]);
  jest.spyOn(getMobClient(), 'post').mockImplementation(async () => {
    hang.trang = [[]];
    return { data: undefined };
  });
  await moPt05();
  await fireEvent.press(screen.getByLabelText(/^Duyệt .*Bữa a/));
  await act(async () => void (await jest.advanceTimersByTimeAsync(500)));
  expect(screen.getByText('Đã gửi đánh giá cho 1 check-in.')).toBeTruthy();
  await act(async () => void (await jest.advanceTimersByTimeAsync(9000)));
  expect(screen.queryByText('Đã gửi đánh giá cho 1 check-in.')).toBeNull();
});
