import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ApiError } from '@/core/api/api-error';
import { lichSuTimKiem } from '@/core/storage/lich-su-tim-kiem';
import { timKiemApi } from '@/features/tim-kiem/api/tim-kiem-api';
import { TimKiemScreen } from '@/features/tim-kiem';

const mockPush = jest.fn();
const mockKho = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (k: string) => mockKho.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => void mockKho.set(k, v)),
  deleteItemAsync: jest.fn(async (k: string) => void mockKho.delete(k)),
}));
jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  useRouter: () => ({ push: mockPush, back: jest.fn(), canGoBack: () => true }),
}));
jest.mock('@/core/auth/session', () => ({
  useSession: () => ({ user: { id: 'toi' } }),
  useOptionalSession: () => ({ user: { id: 'toi' } }),
}));
jest.mock('@/features/tim-kiem/api/tim-kiem-api', () => ({
  timKiemApi: { timNguoi: jest.fn(), timBaiViet: jest.fn() },
}));

const minh = {
  tai_khoan_id: 'n1',
  ten_hien_thi: 'Minh Lê',
  ten_nguoi_dung: 'minhle',
  anh_dai_dien_url: null,
  la_pt: true,
  quan_he: 'ban_be' as const,
};

function ve() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <TimKiemScreen />
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  jest.clearAllMocks();
  await lichSuTimKiem.xoaHet();
  jest.mocked(timKiemApi.timNguoi).mockResolvedValue({ muc: [minh], cursor: null });
  jest.mocked(timKiemApi.timBaiViet).mockResolvedValue({ muc: [], cursor: null });
});

test('gõ thì gợi ý người, bấm vào thì lưu lịch sử và mở hồ sơ', async () => {
  await ve();
  await fireEvent.changeText(screen.getByLabelText('Từ khóa tìm kiếm'), 'mi');

  await waitFor(() => expect(screen.getByText('Minh Lê')).toBeTruthy());
  expect(screen.getByText('@minhle · Bạn bè')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Minh Lê'));

  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/(protected)/ho-so',
    params: { taiKhoanId: 'n1' },
  });
  expect(await lichSuTimKiem.doc('toi')).toEqual([
    { loai: 'nguoi', taiKhoanId: 'n1', ten: 'Minh Lê', tenNguoiDung: 'minhle' },
  ]);
  expect(await lichSuTimKiem.doc('nguoi-khac')).toEqual([]);
});

test('bấm tìm thì ra ba tab, lọc PT ở tab Người', async () => {
  await ve();
  const o = screen.getByLabelText('Từ khóa tìm kiếm');
  await fireEvent.changeText(o, 'tập');
  await fireEvent(o, 'submitEditing');

  await waitFor(() => expect(screen.getByText('Xem tất cả')).toBeTruthy());
  expect(screen.getByText('Không có bài viết nào chứa "tập"')).toBeTruthy();

  await fireEvent.press(screen.getByText('Xem tất cả'));
  await fireEvent.press(await screen.findByText('Học viên'));

  await waitFor(() =>
    expect(timKiemApi.timNguoi).toHaveBeenLastCalledWith(
      expect.objectContaining({ tuKhoa: 'tập', loai: 'hoc_vien' }),
    ),
  );
  expect(await lichSuTimKiem.doc('toi')).toEqual([{ loai: 'tu_khoa', tuKhoa: 'tập' }]);
});

test('xóa từng mục và xóa hết lịch sử', async () => {
  await lichSuTimKiem.ghi('toi', [
    { loai: 'tu_khoa', tuKhoa: 'squat' },
    { loai: 'tu_khoa', tuKhoa: 'bench' },
  ]);
  await ve();

  await fireEvent.press(await screen.findByLabelText('Xóa squat khỏi lịch sử'));
  expect(screen.queryByText('squat')).toBeNull();
  await fireEvent.press(screen.getByText('Xóa hết'));
  expect(screen.queryByText('bench')).toBeNull();
});

test('tải thêm lỗi thì giữ kết quả đang có, không tự gọi lại, bấm Thử lại thì tải tiếp', async () => {
  jest.mocked(timKiemApi.timNguoi).mockResolvedValue({ muc: [minh], cursor: 'c2' });
  await ve();
  const o = screen.getByLabelText('Từ khóa tìm kiếm');
  await fireEvent.changeText(o, 'tập');
  await fireEvent(o, 'submitEditing');
  await fireEvent.press(await screen.findByText('Xem tất cả'));
  const dong = await screen.findByLabelText('Minh Lê');

  jest.mocked(timKiemApi.timNguoi).mockClear();
  jest.mocked(timKiemApi.timNguoi).mockRejectedValue(new ApiError('Mất kết nối.'));
  await fireEvent(dong, 'endReached');
  expect(await screen.findByText('Mất kết nối.')).toBeTruthy();
  expect(screen.getByLabelText('Minh Lê')).toBeTruthy();
  await fireEvent(screen.getByLabelText('Minh Lê'), 'endReached');
  expect(timKiemApi.timNguoi).toHaveBeenCalledTimes(1);

  jest.mocked(timKiemApi.timNguoi).mockResolvedValue({
    muc: [{ ...minh, tai_khoan_id: 'n2', ten_hien_thi: 'Lan Vũ' }],
    cursor: null,
  });
  await fireEvent.press(screen.getByText('Thử lại'));
  expect(await screen.findByLabelText('Lan Vũ')).toBeTruthy();
});

test('tải thêm bài viết lỗi thì giữ bài đang có và cho thử lại', async () => {
  const bai = {
    id: 'b1',
    author: { id: 'n1', name: 'Minh Lê' },
    timeLabel: 'Vừa xong',
    content: 'tập chân',
  };
  jest.mocked(timKiemApi.timBaiViet).mockResolvedValue({ muc: [bai], cursor: 'c2' });
  await ve();
  const o = screen.getByLabelText('Từ khóa tìm kiếm');
  await fireEvent.changeText(o, 'tập');
  await fireEvent(o, 'submitEditing');
  await screen.findByText('tập chân');

  jest.mocked(timKiemApi.timBaiViet).mockClear();
  jest.mocked(timKiemApi.timBaiViet).mockRejectedValue(new ApiError('Mất kết nối.'));
  const cuoi = () => fireEvent(screen.getByTestId('screen-scroll-view'), 'endReached');
  await cuoi();
  expect(await screen.findByText('Thử lại')).toBeTruthy();
  expect(screen.getByText('tập chân')).toBeTruthy();
  await cuoi();
  expect(timKiemApi.timBaiViet).toHaveBeenCalledTimes(1);
});
