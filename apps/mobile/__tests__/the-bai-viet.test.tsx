import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { mapBaiVietDtoToFeedPost, PostCard, useFeedPosts, type BaiVietDto } from '@/features/feed';
import { baoToast } from '@/shared/ui-kit';

jest.mock('@/shared/ui-kit', () => ({
  ...jest.requireActual('@/shared/ui-kit'),
  baoToast: jest.fn(),
}));
jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
}));

const dto = (them?: Partial<BaiVietDto>): BaiVietDto => ({
  id: 'b1',
  tac_gia_id: 't1',
  tac_gia: { id: 't1', ten_hien_thi: 'Minh Lê', anh_dai_dien_url: null },
  noi_dung: 'Xin chào',
  loai_bai_viet: 'hon_hop',
  che_do_hien_thi: 'nguoi_theo_doi',
  trang_thai: 'da_dang',
  chu_de: null,
  hinh_anh_urls: ['https://cdn.test/a.jpg', 'https://cdn.test/b.mp4'],
  so_luot_thich: 0,
  so_binh_luan: 0,
  da_thich: false,
  ngay_dang: '2026-12-30T10:00:00Z',
  ngay_tao: '2026-12-30T10:00:00Z',
  ngay_chinh_sua: null,
  ...them,
});
const the = (post = mapBaiVietDtoToFeedPost(dto())) => (
  <PostCard {...post} timeLabel={post.timeLabel} actions={[]} />
);

test('giữ quyền xem và đánh dấu tệp đang chờ kiểm duyệt; server cũ không trả thì coi như đã duyệt', () => {
  const post = mapBaiVietDtoToFeedPost(
    dto({
      hinh_anh_meta: [
        { file_id: 'f1', blurhash: null, trang_thai_kiem_duyet: 'cho_kiem_duyet' },
        { file_id: 'f2', blurhash: null, trang_thai_kiem_duyet: 'da_duyet' },
      ],
    }),
  );
  expect(post.visibility).toBe('nguoi_theo_doi');
  expect(post.pendingUris).toEqual(['https://cdn.test/a.jpg']);
  expect(
    mapBaiVietDtoToFeedPost(dto({ hinh_anh_meta: [{ file_id: 'f1', blurhash: null }] }))
      .pendingUris,
  ).toEqual([]);
});

test('ảnh chờ duyệt có nhãn "Đang kiểm duyệt", ảnh đã duyệt thì không', async () => {
  const post = mapBaiVietDtoToFeedPost(dto());
  await render(the({ ...post, pendingUris: ['https://cdn.test/a.jpg'] }));
  expect(screen.getAllByText('Đang kiểm duyệt')).toHaveLength(1);

  await render(the(post));
  expect(screen.queryByText('Đang kiểm duyệt')).toBeNull();
});

test('tác giả chưa có ảnh thì hiện chữ cái đầu; không có nút "+"', async () => {
  await render(the());
  expect(screen.getByText('M')).toBeTruthy();
  expect(screen.queryByTestId('avatar-plus-badge')).toBeNull();
});

test('nhãn thời gian tự cập nhật khi màn để mở', async () => {
  jest.useFakeTimers({ now: new Date('2026-12-30T10:34:00Z') });
  try {
    await render(the());
    expect(screen.getByText('34 phút trước')).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(4 * 60_000);
    });
    expect(screen.getByText('38 phút trước')).toBeTruthy();
    await screen.unmount();
  } finally {
    jest.useRealTimers();
  }
});

test('kéo làm mới lỗi thì giữ danh sách cũ và báo ngắn', async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const getPaginatedFeed = jest
    .fn()
    .mockResolvedValueOnce({
      posts: [mapBaiVietDtoToFeedPost(dto())],
      cursor: null,
      hasNextPage: false,
    })
    .mockRejectedValueOnce(new Error('mất mạng'));
  const { result } = await renderHook(
    () => useFeedPosts('for-you', 10, { getPaginatedFeed } as never),
    {
      wrapper,
    },
  );
  await waitFor(() => expect(result.current.posts).toHaveLength(1));
  expect(baoToast).not.toHaveBeenCalled();

  await act(async () => {
    await result.current.lamMoi();
  });
  expect(result.current.posts).toHaveLength(1);
  expect(baoToast).toHaveBeenCalledTimes(1);
});

test('số trên thẻ bài viết dùng dấu chấm ngăn hàng nghìn', async () => {
  const post = mapBaiVietDtoToFeedPost(dto());
  await render(
    <PostCard
      {...post}
      actions={[{ id: 'like', icon: 'heart', active: false, count: 1234, onPress: jest.fn() }]}
    />,
  );
  expect(screen.getByText('1.234')).toBeTruthy();
});
