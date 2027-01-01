import { useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useOptionalSession } from '@/core/auth/session';
import { feedRepository, TAB_DA_LUU, type FeedRepository } from '../api/feed-api';
import type { FeedPostData } from '../types';
import { FEED_QUERY_KEY } from './use-feed-posts';

type DaDoi = Record<string, boolean>;

/**
 * Trạng thái lưu bài. Server trả sẵn trên từng bài (`initialActive.save`); hook chỉ nhớ những bài vừa đổi trong phiên để
 * mọi màn đang giữ bản cũ của bài đó hiện cùng một trạng thái. Nhớ riêng theo tài khoản.
 */
export function useSavedPosts(repository: FeedRepository = feedRepository) {
  const queryClient = useQueryClient();
  const user = useOptionalSession()?.user;
  const taiKhoanId = user?.id ?? '';
  const khoa = useMemo(() => ['bai-viet-da-luu', taiKhoanId], [taiKhoanId]);
  const { data: daDoi } = useQuery<DaDoi>({
    queryKey: khoa,
    queryFn: () => ({}),
    initialData: {},
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const isSaved = useCallback(
    (post: FeedPostData) => daDoi[post.id] ?? post.initialActive?.save ?? false,
    [daDoi],
  );

  /** Đổi ngay trên màn rồi mới gọi server; server từ chối thì trả lại. */
  const toggleSave = useCallback(
    async (post: FeedPostData): Promise<{ luu: boolean; thanhCong: boolean }> => {
      const truoc = queryClient.getQueryData<DaDoi>(khoa)?.[post.id] ?? post.initialActive?.save;
      const luu = !truoc;
      const ghi = (giaTri: boolean) =>
        queryClient.setQueryData<DaDoi>(khoa, (cu) => ({ ...cu, [post.id]: giaTri }));

      ghi(luu);
      try {
        await repository.setSaved(post.id, luu);
      } catch {
        ghi(!luu);
        return { luu, thanhCong: false };
      }
      void queryClient.invalidateQueries({ queryKey: [...FEED_QUERY_KEY, TAB_DA_LUU] });
      return { luu, thanhCong: true };
    },
    [khoa, queryClient, repository],
  );

  return { isSaved, toggleSave };
}

/** Câu báo sau khi bấm lưu hoặc bỏ lưu. */
export function thongBaoLuu({ luu, thanhCong }: { luu: boolean; thanhCong: boolean }): string {
  if (!thanhCong) return luu ? 'Không lưu được bài viết' : 'Không bỏ lưu được bài viết';
  return luu ? 'Đã lưu bài viết' : 'Đã bỏ lưu bài viết';
}
