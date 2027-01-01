import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { Image, Pressable, TextInput, View } from 'react-native';
import { ApiError, toApiError } from '@/core/api/api-error';
import {
  CommentBottomSheet,
  PostDetailScreen,
  useTuongTacBaiViet,
  type FeedPostData,
} from '@/features/feed';
import { donPhienTrongBoNho } from '@/shared/don-phien';
import { bamDoi } from '../test-helpers/bam-doi';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  useLocalSearchParams: () => ({}),
  useRouter: () => ({ push: jest.fn(), back: mockBack, canGoBack: () => true }),
}));
jest.mock('@/core/auth/session', () => ({
  useOptionalSession: () => ({ user: { id: 'toi', ho_ten: 'Tôi Đây' } }),
}));
const mockGet = jest.fn();
const mockPost = jest.fn();
jest.mock('@/core/api/mobile-client', () => ({
  getMobClient: () => ({
    get: (url: string) => mockGet(url),
    post: (...doi: unknown[]) => mockPost(...doi),
  }),
}));

const bai = (id: string, them?: Partial<FeedPostData>): FeedPostData => ({
  id,
  authorId: 'nguoi-khac',
  author: { id: 'nguoi-khac', name: 'Minh Lê' },
  timeLabel: '5 phút trước',
  content: `Nội dung ${id}`,
  counts: { like: 1, comment: 3 },
  ...them,
});
const binhLuan = (id: string, cha: string | null = null) => ({
  id,
  bai_viet_id: 'b1',
  tai_khoan_id: 'nguoi-khac',
  ten_nguoi_dung: 'Khôi',
  anh_dai_dien_url: null,
  noi_dung: `Câu ${id}`,
  tuong_tac_cha_id: cha,
  ngay_tao: '2026-12-28T00:00:00Z',
});

let client: QueryClient;
const boc = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

beforeEach(() => {
  donPhienTrongBoNho();
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } },
  });
  jest.spyOn(Image, 'getSize').mockImplementation(() => undefined as never);
  mockGet.mockImplementation(async (url: string) => ({
    data: url.endsWith('/binh-luan')
      ? [binhLuan('goc'), binhLuan('tra-loi', 'goc'), binhLuan('tra-loi-long', 'tra-loi')]
      : { anh_dai_dien_tep_tin_id: null },
  }));
});
afterEach(() => client.clear());

test('trả lời một câu trả lời vẫn hiện dưới bình luận gốc', async () => {
  await render(<CommentBottomSheet visible post={bai('b1')} onClose={jest.fn()} />, {
    wrapper: boc,
  });

  expect(await screen.findByText('Câu goc')).toBeTruthy();
  expect(screen.getByText('Câu tra-loi')).toBeTruthy();
  expect(screen.getByText('Câu tra-loi-long')).toBeTruthy();
});

test('cha đã bị lọc thì câu trả lời vẫn hiện', async () => {
  mockGet.mockResolvedValue({ data: [binhLuan('mo-coi', 'cha-da-an')] });
  await render(<CommentBottomSheet visible post={bai('b1')} onClose={jest.fn()} />, {
    wrapper: boc,
  });

  expect(await screen.findByText('Câu mo-coi')).toBeTruthy();
});

test('bảng bình luận không còn số chia sẻ cứng; người chưa có ảnh hiện chữ cái đầu', async () => {
  await render(<CommentBottomSheet visible post={bai('b1')} onClose={jest.fn()} />, {
    wrapper: boc,
  });
  await screen.findByText('Câu goc');

  expect(screen.queryByText('6')).toBeNull();
  expect(screen.getAllByText('K').length).toBeGreaterThan(0);
  expect(screen.getByText('T')).toBeTruthy();
});

function HaiBai() {
  const { listProps, overlays } = useTuongTacBaiViet(HAI_BAI);
  return (
    <View>
      {HAI_BAI.map((b) => (
        <Pressable
          key={b.id}
          testID={`mo-${b.id}`}
          onPress={() => listProps.onActionPress(b.id, 'comment')}
        />
      ))}
      {overlays}
    </View>
  );
}
const HAI_BAI = [bai('b1'), bai('b2')];

test('nháp bình luận ở bài này không dính sang bài khác', async () => {
  await render(<HaiBai />, { wrapper: boc });

  await fireEvent.press(screen.getByTestId('mo-b1'));
  await fireEvent.changeText(screen.getByTestId('comment-text-input'), 'nháp bài một');
  await fireEvent.press(await screen.findByTestId('reply-btn-goc'));
  await fireEvent.press(screen.getByTestId('comment-modal-close-button'));
  await fireEvent.press(screen.getByTestId('mo-b2'));

  expect(screen.getByTestId('comment-text-input').props.value).toBe('');
  expect(screen.queryByTestId('replying-bar')).toBeNull();
});

test('chi tiết bài hiện bình luận, bấm trả lời thì mở bảng bình luận đúng câu đó', async () => {
  await render(<PostDetailScreen initialPost={bai('b1')} />, { wrapper: boc });

  const khung = within(screen.getByTestId('post-detail-comments'));
  expect(await khung.findByText('Câu tra-loi-long')).toBeTruthy();

  await fireEvent.press(khung.getByTestId('reply-btn-goc'));
  expect(screen.getByTestId('comment-bottom-sheet-modal')).toBeTruthy();
  expect(screen.getByText('@Khôi')).toBeTruthy();
});

test('chi tiết bài: nút "..." mở menu; "Không quan tâm" thì thoát màn', async () => {
  await render(<PostDetailScreen initialPost={bai('b1')} />, { wrapper: boc });

  await fireEvent.press(screen.getByTestId('post-more-button'));
  await fireEvent.press(screen.getByTestId('option-not-interested'));

  await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
});

test('bài của mình: menu có Xóa, không có Không quan tâm và Báo cáo; ảnh không có Báo cáo ảnh', async () => {
  const cuaToi = bai('b1', { authorId: 'toi', imageUris: ['https://cdn.test/a.jpg'] });
  await render(<PostDetailScreen initialPost={cuaToi} />, { wrapper: boc });

  await fireEvent.press(screen.getByTestId('post-more-button'));
  expect(screen.getByTestId('option-delete-post')).toBeTruthy();
  expect(screen.queryByTestId('option-not-interested')).toBeNull();
  expect(screen.queryByTestId('option-report-post')).toBeNull();
  await fireEvent.press(screen.getByTestId('options-sheet-backdrop'));

  await fireEvent.press(screen.getByTestId('post-stack-image-0'));
  await fireEvent.press(screen.getByTestId('post-image-viewer-more'));
  expect(screen.getByText('Lưu bài viết')).toBeTruthy();
  expect(screen.queryByText('Báo cáo ảnh')).toBeNull();
});

test('trình xem ảnh nằm ngoài khung nhận cử chỉ thoát màn', async () => {
  await render(
    <PostDetailScreen initialPost={bai('b1', { imageUris: ['https://cdn.test/a.jpg'] })} />,
    {
      wrapper: boc,
    },
  );
  await fireEvent.press(screen.getByTestId('post-stack-image-0'));

  expect(screen.getByTestId('post-image-viewer-container')).toBeTruthy();
  const khung = screen.getByTestId('post-detail-screen-container');
  expect(khung.props.onMoveShouldSetResponder).toBeDefined();
  expect(within(khung).queryByTestId('post-image-viewer-container')).toBeNull();
});

test('gửi bình luận lỗi mạng: báo lỗi và giữ chữ đã gõ', async () => {
  const loi = new Error('Network Error');
  mockPost.mockRejectedValueOnce(loi);
  await render(<CommentBottomSheet visible post={bai('b1')} onClose={jest.fn()} />, { wrapper: boc });
  const o = screen.getByPlaceholderText(/bình luận/i);
  await fireEvent.changeText(o, 'Hay quá');

  await fireEvent.press(screen.getByLabelText('Gửi bình luận'));

  expect(await screen.findByText(toApiError(loi).message)).toBeTruthy();
  expect(o.props.value).toBe('Hay quá');
});

test('tải bình luận lỗi thì nói lý do và cho thử lại, không báo "Chưa có bình luận nào."', async () => {
  mockGet.mockRejectedValue(new ApiError('Mất kết nối.'));
  await render(<CommentBottomSheet visible post={bai('b1')} onClose={jest.fn()} />, {
    wrapper: boc,
  });
  expect(await screen.findByText('Mất kết nối.')).toBeTruthy();
  expect(screen.queryByText('Chưa có bình luận nào.')).toBeNull();

  mockGet.mockResolvedValue({ data: [binhLuan('goc')] });
  await fireEvent.press(screen.getByRole('button', { name: 'Thử lại' }));

  expect(await screen.findByText('Câu goc')).toBeTruthy();
});

test('tải lại bình luận lỗi thì giữ bình luận đang có', async () => {
  await render(<CommentBottomSheet visible post={bai('b1')} onClose={jest.fn()} />, {
    wrapper: boc,
  });
  await screen.findByText('Câu goc');

  mockGet.mockRejectedValue(new ApiError('Mất kết nối.'));
  await act(async () => {
    await client.refetchQueries({ queryKey: ['feed', 'comments'] });
    // react-query báo cho màn ở nhịp sau.
    await new Promise((xong) => setTimeout(xong, 20));
  });

  expect(screen.getByText('Câu goc')).toBeTruthy();
  expect(screen.queryByText('Mất kết nối.')).toBeNull();
});

test('mở bài bằng link: mất mạng thì cho thử lại, bài không còn (404) thì báo không tìm thấy', async () => {
  mockGet.mockRejectedValue(new ApiError('Mất kết nối.'));
  await render(<PostDetailScreen postId="b9" />, { wrapper: boc });
  expect(await screen.findByText('Mất kết nối.')).toBeTruthy();
  expect(screen.queryByText('Không tìm thấy bài viết này.')).toBeNull();

  mockGet.mockRejectedValue(new ApiError('Không tìm thấy.', 404));
  await fireEvent.press(screen.getByRole('button', { name: 'Thử lại' }));

  expect(await screen.findByText('Không tìm thấy bài viết này.')).toBeTruthy();
});

test('gõ tiếp trong lúc bình luận đang gửi thì giữ phần gõ thêm', async () => {
  let xong: (tra: unknown) => void = () => undefined;
  mockPost.mockReturnValueOnce(new Promise((resolve) => (xong = resolve)));
  await render(<CommentBottomSheet visible post={bai('b1')} onClose={jest.fn()} />, {
    wrapper: boc,
  });
  const o = screen.getByTestId('comment-text-input');
  await fireEvent.changeText(o, 'Câu một');
  await fireEvent.press(screen.getByLabelText('Gửi bình luận'));
  expect(o.props.value).toBe('');

  await fireEvent.changeText(o, 'Câu hai');
  await act(async () => xong({ data: binhLuan('moi') }));

  expect(o.props.value).toBe('Câu hai');
});

test('gửi lỗi khi đã gõ tiếp thì trả lại câu cũ, không mất câu nào', async () => {
  let hong: (loi: Error) => void = () => undefined;
  mockPost.mockReturnValueOnce(new Promise((_xong, reject) => (hong = reject)));
  await render(<CommentBottomSheet visible post={bai('b1')} onClose={jest.fn()} />, {
    wrapper: boc,
  });
  await fireEvent.press(await screen.findByTestId('reply-btn-goc'));
  const o = screen.getByTestId('comment-text-input');
  await fireEvent.changeText(o, 'Câu một');
  await fireEvent.press(screen.getByLabelText('Gửi bình luận'));
  await fireEvent.changeText(o, 'Câu hai');
  await act(async () => hong(new ApiError('Mất kết nối.')));

  expect(o.props.value).toBe('Câu một Câu hai');
  expect(screen.getByTestId('replying-bar')).toBeTruthy();
});

test('mở bằng nút Trả lời thì đưa con trỏ vào ô nhập sau khi cửa sổ hiện, để bàn phím bật (TC-064)', async () => {
  await render(
    <CommentBottomSheet visible post={bai('b1')} traLoiBanDau={binhLuan('goc')} onClose={jest.fn()} />,
    { wrapper: boc },
  );
  const o = screen.getByTestId('comment-text-input');
  expect(o.props.autoFocus).toBeFalsy();
  const focus = jest.spyOn(TextInput.prototype as unknown as { focus(): void }, 'focus');

  await fireEvent(screen.getByTestId('comment-bottom-sheet-modal'), 'show');

  await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
});

test('bấm đôi nút gửi: chỉ gửi một bình luận, gửi xong thì gửi tiếp được', async () => {
  mockPost.mockReset().mockResolvedValue({ data: binhLuan('moi') });
  await render(<CommentBottomSheet visible post={bai('b1')} onClose={jest.fn()} />, {
    wrapper: boc,
  });
  await screen.findByText('Câu goc');
  for (const lan of [1, 2]) {
    await fireEvent.changeText(screen.getByPlaceholderText(/bình luận/i), 'Hay quá');
    await bamDoi(screen.getByLabelText('Gửi bình luận'));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(lan));
    await act(async () => {});
  }
  // Mỗi bình luận một mã riêng để server nhận ra lần gửi lặp do mạng.
  const ma = mockPost.mock.calls.map((goi) => goi[1].ma_binh_luan_client);
  expect(ma[0]).toEqual(expect.any(String));
  expect(new Set(ma).size).toBe(2);
});

test('gửi hỏng rồi đóng bảng: mở lại vẫn còn chữ, gửi lại dùng đúng mã cũ', async () => {
  mockPost.mockReset().mockRejectedValueOnce(new ApiError('Mất kết nối.')).mockResolvedValue({ data: binhLuan('moi') });
  const bang = <CommentBottomSheet visible post={bai('b1')} onClose={jest.fn()} />;
  const lan1 = await render(bang, { wrapper: boc });
  await fireEvent.changeText(screen.getByTestId('comment-text-input'), 'Hay quá');
  await fireEvent.press(screen.getByLabelText('Gửi bình luận'));
  await screen.findByText('Mất kết nối.');
  await lan1.unmount();

  await render(bang, { wrapper: boc });
  expect(screen.getByTestId('comment-text-input').props.value).toBe('Hay quá');
  await fireEvent.press(screen.getByLabelText('Gửi bình luận'));
  await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));

  const ma = mockPost.mock.calls.map((goi) => goi[1].ma_binh_luan_client);
  expect(ma[0]).toBe(ma[1]);
});

test('server đã nhận mà mất phản hồi: tải lại thấy câu đó thì bỏ khỏi ô, giữ phần gõ thêm', async () => {
  let hong: (loi: Error) => void = () => undefined;
  mockPost.mockReset().mockReturnValueOnce(new Promise((_xong, tuChoi) => (hong = tuChoi)));
  await render(<CommentBottomSheet visible post={bai('b1')} onClose={jest.fn()} />, { wrapper: boc });
  await screen.findByText('Câu goc');
  const o = screen.getByTestId('comment-text-input');
  await fireEvent.changeText(o, 'Câu đầu');
  await fireEvent.press(screen.getByLabelText('Gửi bình luận'));
  await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
  await fireEvent.changeText(o, 'câu hai');
  mockGet.mockResolvedValue({ data: [binhLuan('goc'), binhLuan(mockPost.mock.calls[0][1].ma_binh_luan_client)] });

  await act(async () => hong(new ApiError('Mất kết nối.')));

  await waitFor(() => expect(o.props.value).toBe('câu hai'));
});
