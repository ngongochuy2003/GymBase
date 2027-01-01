import { useCallback, useMemo } from 'react';
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { toApiError } from '@/core/api/api-error';
import { baoToast } from '@/shared/ui-kit';
import { feedRepository, type FeedPageResult, type FeedRepository } from '../api/feed-api';
import type { FeedPostData } from '../types';

export const FEED_QUERY_KEY = ['feed', 'posts'] as const;
export const DEFAULT_FEED_PAGE_SIZE = 10;

export function useFeedPosts(
  tab: string,
  pageSize = DEFAULT_FEED_PAGE_SIZE,
  repository: FeedRepository = feedRepository,
) {
  const query = useInfiniteQuery({
    queryKey: [...FEED_QUERY_KEY, tab, pageSize],
    queryFn: ({ pageParam }) => repository.getPaginatedFeed(tab, pageParam, pageSize),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.cursor ?? undefined,
  });

  // Giữ nguyên tham chiếu khi dữ liệu không đổi, để thẻ bài đã memo khỏi vẽ lại.
  const posts = useMemo(() => query.data?.pages.flatMap((page) => page.posts) ?? [], [query.data]);

  const { refetch } = query;
  const coBai = posts.length > 0;
  /** Kéo làm mới: lỗi thì giữ danh sách đang có và báo ngắn (danh sách rỗng đã tự hiện lỗi). */
  const lamMoi = useCallback(async () => {
    const { isError, error } = await refetch();
    if (isError && coBai) baoToast(toApiError(error).message);
  }, [coBai, refetch]);

  return {
    ...query,
    posts,
    lamMoi,
    hasNextPage: Boolean(query.hasNextPage),
    isFetchingNextPage: query.isFetchingNextPage,
    fetchNextPage: query.fetchNextPage,
  };
}

export function useToggleLikeMutation(repository: FeedRepository = feedRepository) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (postId: string) => repository.toggleLike(postId),
    onSuccess: (result) => {
      const apThich = (post: FeedPostData): FeedPostData =>
        post.id === result.bai_viet_id
          ? {
              ...post,
              counts: { ...post.counts, like: result.so_luot_thich },
              initialActive: { ...post.initialActive, like: result.da_thich },
            }
          : post;
      queryClient.setQueriesData<InfiniteData<FeedPageResult>>(
        { queryKey: FEED_QUERY_KEY },
        (old) => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              posts: page.posts.map(apThich),
            })),
          };
        },
      );
      // Sửa thẳng bản đang có thay vì tải lại cả bài: tải lại thì ảnh nhận URL mới và nạp lại.
      queryClient.setQueryData<FeedPostData | null>(
        ['post-detail', result.bai_viet_id],
        (bai) => bai && apThich(bai),
      );
      void queryClient.invalidateQueries({ queryKey: ['bai-viet-ho-so'] });
    },
    onError: (loi) => baoToast(toApiError(loi).message),
  });
}

export function useDeletePostMutation(repository: FeedRepository = feedRepository) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (postId: string) => repository.deletePost(postId),
    onSuccess: (_data, postId) => {
      queryClient.setQueriesData<InfiniteData<FeedPageResult>>(
        { queryKey: FEED_QUERY_KEY },
        (old) => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              posts: page.posts.filter((post) => post.id !== postId),
            })),
          };
        },
      );
      void queryClient.invalidateQueries({ queryKey: FEED_QUERY_KEY });
      // Trang cá nhân cũng liệt kê bài và số bài.
      void queryClient.invalidateQueries({ queryKey: ['bai-viet-ho-so'] });
      void queryClient.invalidateQueries({ queryKey: ['ho-so-cong-khai'] });
    },
  });
}
