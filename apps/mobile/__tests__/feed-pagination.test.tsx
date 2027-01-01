import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { AxiosInstance } from 'axios';
import type { ReactNode } from 'react';
import {
  createFeedRepository,
  useFeedPosts,
  PostList,
  type BaiVietDto,
  type FeedPostData,
} from '@/features/feed';

jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  useRouter: () => ({ navigate: jest.fn(), back: jest.fn(), canGoBack: () => false }),
}));

function createMockPostDto(id: string, authorName: string): BaiVietDto {
  return {
    id,
    tac_gia_id: `author-${id}`,
    tac_gia: {
      id: `author-${id}`,
      ten_hien_thi: authorName,
      anh_dai_dien_url: null,
    },
    noi_dung: `Nội dung bài viết số ${id}`,
    loai_bai_viet: 'hon_hop',
    che_do_hien_thi: 'cong_khai',
    trang_thai: 'da_dang',
    chu_de: 'workout',
    hinh_anh_urls: [],
    so_luot_thich: 5,
    so_binh_luan: 2,
    da_thich: false,
    ngay_dang: '2026-11-15T08:00:00Z',
    ngay_tao: '2026-11-15T08:00:00Z',
    ngay_chinh_sua: null,
  };
}

describe('Feed Pagination & Lazy Loading', () => {
  test('createFeedRepository.getPaginatedFeed gửi con trỏ và biết còn đoạn sau hay không', async () => {
    const get = jest.fn().mockResolvedValueOnce({
      data: {
        data: [createMockPostDto('1', 'Minh Lê'), createMockPostDto('2', 'Văn Nam')],
        meta: { page_size: 2, has_more: true, cursor: 'c1' },
      },
    });
    get.mockResolvedValueOnce({
      data: {
        data: [createMockPostDto('3', 'Tuấn Minh')],
        meta: { page_size: 2, has_more: false, cursor: null },
      },
    });
    const repo = createFeedRepository({ get, post: jest.fn() } as unknown as AxiosInstance);

    const dau = await repo.getPaginatedFeed('for-you', null, 2);
    const sau = await repo.getPaginatedFeed('for-you', dau.cursor, 2);

    expect(get).toHaveBeenNthCalledWith(1, '/baiviet/feed', {
      params: { tab: 'for-you', page_size: 2 },
    });
    expect(get).toHaveBeenNthCalledWith(2, '/baiviet/feed', {
      params: { tab: 'for-you', page_size: 2, cursor: 'c1' },
    });
    expect(dau.posts[0]?.author.name).toBe('Minh Lê');
    expect(dau.hasNextPage).toBe(true);
    expect(sau.hasNextPage).toBe(false);
  });

  test('bài đã lưu tải từ đường riêng, lưu và bỏ lưu gọi đúng API', async () => {
    const get = jest.fn().mockResolvedValue({
      data: { data: [{ ...createMockPostDto('1', 'Minh Lê'), da_luu: true }], meta: {} },
    });
    const post = jest.fn().mockResolvedValue({ data: {} });
    const xoa = jest.fn().mockResolvedValue({ data: {} });
    const repo = createFeedRepository({ get, post, delete: xoa } as unknown as AxiosInstance);

    const ds = await repo.getPaginatedFeed('da-luu', null, 10);
    await repo.setSaved('1', true);
    await repo.setSaved('1', false);

    expect(get).toHaveBeenCalledWith('/baiviet/da-luu', { params: { page_size: 10 } });
    expect(ds.posts[0]?.initialActive?.save).toBe(true);
    expect(post).toHaveBeenCalledWith('/baiviet/1/luu');
    expect(xoa).toHaveBeenCalledWith('/baiviet/1/luu');
  });

  test('useFeedPosts hook hỗ trợ infinite scrolling với fetchNextPage', async () => {
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
      },
    });

    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    const mockRepo = {
      getFeedPosts: jest.fn(),
      getPostById: jest.fn(),
      toggleLike: jest.fn(),
      setSaved: jest.fn(),
      getComments: jest.fn(),
      addComment: jest.fn(),
      getPaginatedFeed: jest.fn().mockImplementation((_tab, cursor) => {
        if (cursor === null) {
          return Promise.resolve({
            posts: [
              {
                id: 'p1',
                author: { name: 'Người dùng 1' },
                timeLabel: '1 giờ trước',
                content: 'Bài viết 1',
              },
            ],
            cursor: 'c1',
            hasNextPage: true,
          });
        }
        return Promise.resolve({
          posts: [
            {
              id: 'p2',
              author: { name: 'Người dùng 2' },
              timeLabel: 'Vừa xong',
              content: 'Bài viết 2',
            },
          ],
          cursor: null,
          hasNextPage: false,
        });
      }),
      deletePost: jest.fn(),
    };

    const { result } = await renderHook(() => useFeedPosts('for-you', 1, mockRepo), { wrapper });

    // Đợi query trang 1 hoàn tất
    await waitFor(() => expect(result.current.posts.length).toBe(1));
    expect(result.current.posts[0]?.content).toBe('Bài viết 1');
    expect(result.current.hasNextPage).toBe(true);

    // Kích hoạt fetchNextPage
    await act(async () => {
      await result.current.fetchNextPage();
    });

    await waitFor(() => expect(result.current.posts.length).toBe(2));
    expect(result.current.posts[1]?.content).toBe('Bài viết 2');
    expect(result.current.hasNextPage).toBe(false);
  });

  test('PostList tải đoạn sau từ lúc còn cách cuối hai màn hình', async () => {
    await render(<PostList posts={[]} actionTemplates={[]} />);

    expect(screen.getByTestId('screen-scroll-view').props.onEndReachedThreshold).toBe(2);
  });

  test('PostList render danh sách với loading indicator và end-of-list message', async () => {
    const samplePosts: FeedPostData[] = [
      {
        id: 'post-1',
        author: { name: 'HLV Minh' },
        timeLabel: '10 phút trước',
        content: 'Lịch tập ngực hôm nay',
      },
    ];

    // Case 1: Đang tải trang tiếp theo -> hiển thị spinner
    const { rerender } = await render(
      <PostList
        posts={samplePosts}
        actionTemplates={[]}
        isFetchingNextPage={true}
        hasNextPage={true}
      />,
    );

    expect(screen.getByTestId('feed-loading-more')).toBeTruthy();
    expect(screen.getByText('Đang tải thêm bài viết...')).toBeTruthy();

    // Case 2: Đã xem hết bài viết -> hiển thị thông báo kết thúc
    await rerender(
      <PostList
        posts={samplePosts}
        actionTemplates={[]}
        isFetchingNextPage={false}
        hasNextPage={false}
      />,
    );

    expect(screen.getByTestId('feed-end-of-list')).toBeTruthy();
    expect(screen.getByText('Bạn đã xem hết bài viết mới nhất')).toBeTruthy();
  });

  test('PostList kích hoạt onEndReached khi cuộn đến ngưỡng', async () => {
    const handleEndReached = jest.fn();
    const samplePosts: FeedPostData[] = [
      {
        id: 'post-1',
        author: { name: 'HLV Minh' },
        timeLabel: '10 phút trước',
        content: 'Bài viết 1',
      },
    ];

    await render(
      <PostList posts={samplePosts} actionTemplates={[]} onEndReached={handleEndReached} />,
    );

    const flatList = screen.getByTestId('screen-scroll-view');
    fireEvent(flatList, 'onEndReached');

    expect(handleEndReached).toHaveBeenCalled();
  });
});

test('nút X chỉ hiện ở bài được phép xóa', async () => {
  const bai = (id: string) => ({
    id,
    author: { name: id },
    timeLabel: 'vừa xong',
    content: id,
  });
  await render(
    <PostList
      posts={[bai('cua-toi'), bai('nguoi-khac')] as never}
      actionTemplates={[]}
      onDeletePress={jest.fn()}
      coTheXoa={(p) => p.id === 'cua-toi'}
    />,
  );

  expect(screen.getAllByTestId('post-delete-button')).toHaveLength(1);
});
