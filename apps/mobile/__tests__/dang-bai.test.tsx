import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { ApiError } from '@/core/api/api-error';
import { ComposerScreen, composerRepository, toBaiVietCreateDto } from '@/features/composer';
import { ThemeProvider } from '@/shared/theme/theme';
import { baoToast } from '@/shared/ui-kit';
import { bamDoi } from '../test-helpers/bam-doi';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  useRouter: () => ({ navigate: jest.fn(), back: mockBack, canGoBack: () => true }),
}));
jest.mock('@/core/auth/session', () => ({
  useSession: () => ({ user: { id: 'toi', ho_ten: 'Tôi Đây' } }),
  useOptionalSession: () => ({ user: { id: 'toi', ho_ten: 'Tôi Đây' } }),
}));
jest.mock('@/core/api/mobile-client', () => ({
  getMobClient: () => ({ get: jest.fn(async () => ({ data: { anh_dai_dien_tep_tin_id: null } })) }),
}));
jest.mock('@/shared/ui-kit', () => ({
  ...jest.requireActual('@/shared/ui-kit'),
  baoToast: jest.fn(),
}));

let client: QueryClient;
const boc = ({ children }: { children: ReactNode }) => (
  <ThemeProvider>
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  </ThemeProvider>
);
beforeEach(() => {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } },
  });
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => {
  jest.restoreAllMocks();
  client.clear();
});
const oNhap = () => screen.getByLabelText('Nội dung bài viết');

test('không chọn chủ đề thì không gửi chủ đề (server khỏi nối hashtag)', () => {
  const dto = toBaiVietCreateDto({
    content: 'Chào',
    mediaUris: [],
    topicIds: [],
    visibilityId: 'public',
  });
  expect(dto.chu_de).toBeUndefined();
});

test('đăng bài chỉ có chữ: gửi đúng nội dung, không kèm chủ đề', async () => {
  const createPost = jest.spyOn(composerRepository, 'createPost').mockResolvedValue({} as never);
  await render(<ComposerScreen />, { wrapper: boc });
  await fireEvent.changeText(oNhap(), 'Chào buổi sáng');
  await fireEvent.press(screen.getByLabelText('Đăng'));

  await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
  expect(createPost.mock.calls[0]![0]).toMatchObject({ content: 'Chào buổi sáng', topicIds: [] });
  expect(baoToast).toHaveBeenLastCalledWith('Đăng bài thành công!');
  expect(Alert.alert).not.toHaveBeenCalled();
});

test('chưa nhập gì thì đóng luôn, đã nhập thì hỏi trước khi bỏ', async () => {
  await render(<ComposerScreen />, { wrapper: boc });
  await fireEvent.press(screen.getByLabelText('Đóng'));
  expect(mockBack).toHaveBeenCalledTimes(1);

  await fireEvent.changeText(oNhap(), 'Nháp dở');
  await fireEvent.press(screen.getByLabelText('Đóng'));
  expect(mockBack).toHaveBeenCalledTimes(1);
  expect(Alert.alert).toHaveBeenCalledTimes(1);
});

test('chặn 5000 ký tự và báo rõ khi chạm giới hạn', async () => {
  await render(<ComposerScreen />, { wrapper: boc });
  expect(oNhap().props.maxLength).toBe(5000);

  await fireEvent.changeText(oNhap(), 'a'.repeat(4600));
  expect(screen.getByText('4600/5000 ký tự')).toBeTruthy();
  await fireEvent.changeText(oNhap(), 'a'.repeat(5000));
  expect(screen.getByText('Đã đạt tối đa 5000 ký tự')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Hashtag'));
  expect(oNhap().props.value).toHaveLength(5000);
});

test('đăng lỗi thì hiện đúng câu của server và giữ nội dung', async () => {
  jest
    .spyOn(composerRepository, 'createPost')
    .mockRejectedValue(new ApiError('Nội dung tối đa 5000 ký tự.', 422));
  await render(<ComposerScreen />, { wrapper: boc });
  await fireEvent.changeText(oNhap(), 'Bài dài');
  await fireEvent.press(screen.getByLabelText('Đăng'));

  await waitFor(() => expect(baoToast).toHaveBeenLastCalledWith('Nội dung tối đa 5000 ký tự.'));
  expect(oNhap().props.value).toBe('Bài dài');
  expect(mockBack).not.toHaveBeenCalled();
});

test('gõ tới dưới mép khung thì cuộn theo dòng cuối, sửa ở giữa thì để yên', async () => {
  const { useGiuDongDangGo } = jest.requireActual<
    typeof import('@/features/composer/hooks/use-giu-dong-dang-go')
  >('@/features/composer/hooks/use-giu-dong-dang-go');
  const { renderHook } = jest.requireActual<typeof import('@testing-library/react-native')>(
    '@testing-library/react-native',
  );
  const { result } = await renderHook(() => useGiuDongDangGo('a'.repeat(100)));
  const scrollTo = jest.fn();
  result.current.cuonProps.ref.current = { scrollTo } as never;
  const layout = (y: number, height: number) =>
    ({ nativeEvent: { layout: { x: 0, y, width: 1, height } } }) as never;
  const chon = (end: number) => ({ nativeEvent: { selection: { start: end, end } } }) as never;

  result.current.cuonProps.onLayout(layout(0, 300));
  result.current.oNhapProps.onSelectionChange(chon(50));
  result.current.oNhapProps.onLayout(layout(100, 400));
  expect(scrollTo).not.toHaveBeenCalled();

  result.current.oNhapProps.onSelectionChange(chon(100));
  expect(scrollTo).toHaveBeenLastCalledWith({ y: 200, animated: false });
});

test('rời màn khi đang đăng mà đăng lỗi thì mở lại còn nguyên bài; mở lần nữa thì trống', async () => {
  let hong: (loi: Error) => void = () => undefined;
  jest
    .spyOn(composerRepository, 'createPost')
    .mockReturnValue(new Promise((_xong, reject) => (hong = reject)));
  const man = await render(<ComposerScreen />, { wrapper: boc });
  await fireEvent.changeText(oNhap(), 'Bài dài');
  await fireEvent.press(screen.getByLabelText('Quyền xem: Công khai'));
  await fireEvent.press(screen.getByLabelText('Chỉ người theo dõi'));
  await fireEvent.press(screen.getByLabelText('Đăng'));
  await man.unmount();
  await act(async () => hong(new ApiError('Mất kết nối.')));
  expect(baoToast).toHaveBeenLastCalledWith(
    'Mất kết nối. Nội dung được giữ lại ở màn Đăng bài.',
  );

  const lan2 = await render(<ComposerScreen />, { wrapper: boc });
  expect(oNhap().props.value).toBe('Bài dài');
  expect(screen.getByLabelText('Quyền xem: Chỉ người theo dõi')).toBeTruthy();
  await lan2.unmount();

  await render(<ComposerScreen />, { wrapper: boc });
  expect(oNhap().props.value).toBe('');
});

test('đăng xong thì trang cá nhân cũng tải lại bài và số bài', async () => {
  jest.spyOn(composerRepository, 'createPost').mockResolvedValue({} as never);
  const taiLai = jest.spyOn(client, 'invalidateQueries');
  await render(<ComposerScreen />, { wrapper: boc });
  await fireEvent.changeText(oNhap(), 'Chào');
  await fireEvent.press(screen.getByLabelText('Đăng'));

  await waitFor(() => expect(taiLai).toHaveBeenCalledWith({ queryKey: ['bai-viet-ho-so'] }));
  expect(taiLai).toHaveBeenCalledWith({ queryKey: ['ho-so-cong-khai'] });
});

test('bấm đôi nút Đăng: chỉ tạo một bài; đăng lỗi thì bấm lại được', async () => {
  const createPost = jest
    .spyOn(composerRepository, 'createPost')
    .mockRejectedValueOnce(new Error('mạng'))
    .mockResolvedValue({} as never);
  await render(<ComposerScreen />, { wrapper: boc });
  await fireEvent.changeText(oNhap(), 'Chào buổi sáng');
  await bamDoi(screen.getByLabelText('Đăng'));
  await waitFor(() => expect(screen.getByLabelText('Đăng')).toBeEnabled());
  expect(createPost).toHaveBeenCalledTimes(1);

  await bamDoi(screen.getByLabelText('Đăng'));
  await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
  expect(createPost).toHaveBeenCalledTimes(2);
});

describe('đăng lỗi khi màn Đăng bài đã mở lại', () => {
  async function dangRoiMoLai() {
    let hong: (loi: Error) => void = () => undefined;
    jest
      .spyOn(composerRepository, 'createPost')
      .mockReturnValue(new Promise((_xong, reject) => (hong = reject)));
    const man = await render(<ComposerScreen />, { wrapper: boc });
    await fireEvent.changeText(oNhap(), 'Bài trước');
    await fireEvent.press(screen.getByLabelText('Đăng'));
    await man.unmount();
    const lan2 = await render(<ComposerScreen />, { wrapper: boc });
    return { lan2, baoHong: () => act(async () => hong(new ApiError('Mất kết nối.'))) };
  }

  test('màn đang trống thì điền luôn bài vừa hỏng', async () => {
    const { baoHong } = await dangRoiMoLai();
    expect(oNhap().props.value).toBe('');
    await baoHong();
    expect(oNhap().props.value).toBe('Bài trước');
  });

  test('đang viết bài khác thì để yên, lần mở sau mới điền', async () => {
    const { lan2, baoHong } = await dangRoiMoLai();
    await fireEvent.changeText(oNhap(), 'Bài mới');
    await baoHong();
    expect(oNhap().props.value).toBe('Bài mới');
    await lan2.unmount();
    await render(<ComposerScreen />, { wrapper: boc });
    expect(oNhap().props.value).toBe('Bài trước');
  });
});
