import { useCallback, useMemo, useState } from 'react';
import { Alert, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useOptionalSession } from '@/core/auth/session';
import { BaoCaoSheet } from '@/features/kiem-duyet';
import { moMan } from '@/shared/navigation';
import { baoToast } from '@/shared/ui-kit';
import type { BinhLuanDto } from '../api/feed-api';
import { CommentBottomSheet } from '../components/comment-bottom-sheet';
import { PostOptionsSheet } from '../components/post-options-sheet';
import type { FeedPostData } from '../types';
import { copyPostLink } from '../utils/post-actions';
import { useBaiDaAn } from './use-bai-da-an';
import { useDeletePostMutation, useToggleLikeMutation } from './use-feed-posts';
import { thongBaoLuu, useSavedPosts } from './use-saved-posts';

/**
 * Tương tác trên một danh sách bài viết (thích, lưu, bình luận, chia sẻ, ẩn, xóa, báo cáo), dùng chung cho bảng tin, kết quả
 * tìm kiếm và chi tiết bài. Trả `posts` đã bỏ bài vừa ẩn, `listProps` cho `PostList`, `moBinhLuan` và `overlays` để vẽ cạnh
 * danh sách. `khiBoBai` chạy sau khi ẩn (không quan tâm) hoặc xóa xong một bài, để màn chỉ hiện bài đó biết mà thoát.
 */
export function useTuongTacBaiViet(posts: FeedPostData[], khiBoBai?: () => void) {
  const router = useRouter();
  const taiKhoanId = useOptionalSession()?.user?.id;
  const { mutateAsync: toggleLike } = useToggleLikeMutation();
  const { mutate: xoaBai } = useDeletePostMutation();
  const [baiBaoCao, setBaiBaoCao] = useState<FeedPostData | null>(null);
  const { isSaved, toggleSave } = useSavedPosts();

  const { daAn, anBai } = useBaiDaAn();
  const [dangBinhLuan, setDangBinhLuan] = useState<{
    post: FeedPostData;
    traLoi?: BinhLuanDto;
  } | null>(null);
  const [optionsPost, setOptionsPost] = useState<FeedPostData | null>(null);

  const postsWithSaved = useMemo(() => {
    return posts
      .filter((post) => !daAn.includes(post.id))
      .map((post) => ({
        ...post,
        initialActive: {
          ...post.initialActive,
          save: isSaved(post),
        },
      }));
  }, [daAn, isSaved, posts]);

  const moBinhLuan = useCallback(
    (post: FeedPostData, traLoi?: BinhLuanDto) => setDangBinhLuan({ post, traLoi }),
    [],
  );

  const handleToggleSave = useCallback(
    (post: FeedPostData) => {
      void toggleSave(post).then((ketQua) => baoToast(thongBaoLuu(ketQua)));
    },
    [toggleSave],
  );

  const handleCopyLink = useCallback((post: FeedPostData) => {
    void copyPostLink(post.id)
      .then(() => baoToast('Đã sao chép liên kết'))
      .catch(() => baoToast('Không thể sao chép liên kết'));
  }, []);

  const handleActionPress = useCallback(
    (postId: string, actionId: string): void | Promise<unknown> => {
      if (actionId === 'like') return toggleLike(postId);
      const post = posts.find((p) => p.id === postId);
      if (!post) return;
      if (actionId === 'save') handleToggleSave(post);
      else if (actionId === 'comment') moBinhLuan(post);
      else if (actionId === 'share') handleCopyLink(post);
    },
    [handleCopyLink, handleToggleSave, moBinhLuan, posts, toggleLike],
  );

  const handleNotInterested = useCallback(
    (post: FeedPostData) => {
      anBai(post.id);
      baoToast('Đã ẩn bài viết khỏi bảng tin');
      khiBoBai?.();
    },
    [anBai, khiBoBai],
  );

  // Gửi xong thì ẩn bài ngay; các lần tải sau server đã lọc bài người này báo cáo.
  const handleDaBaoCao = useCallback(() => {
    if (baiBaoCao) anBai(baiBaoCao.id);
  }, [anBai, baiBaoCao]);

  // Chỉ xóa bài của mình; muốn ẩn bài người khác thì dùng "Không quan tâm" trong menu ba chấm.
  const coTheXoa = useCallback(
    (post: FeedPostData) => Boolean(taiKhoanId && post.authorId === taiKhoanId),
    [taiKhoanId],
  );

  const executeDeletePost = useCallback(
    (post: FeedPostData) => {
      xoaBai(post.id, {
        onSuccess: () => {
          anBai(post.id);
          baoToast('Đã xóa bài viết');
          khiBoBai?.();
        },
        onError: () => {
          baoToast('Không thể xóa bài viết. Vui lòng thử lại.');
        },
      });
    },
    [anBai, khiBoBai, xoaBai],
  );

  const handleDeletePress = useCallback(
    (post: FeedPostData) => {
      const title = 'Xóa bài viết';
      const message = 'Bạn có chắc chắn muốn xóa bài viết này không?';

      if (Platform.OS === 'web') {
        const confirmFn = globalThis.confirm;
        if (typeof confirmFn !== 'function' || confirmFn(message)) {
          executeDeletePost(post);
        }
        return;
      }

      Alert.alert(title, message, [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Xóa', style: 'destructive', onPress: () => executeDeletePost(post) },
      ]);
    },
    [executeDeletePost],
  );

  const handleOpenPostDetail = useCallback(
    (post: FeedPostData) => {
      // Không truyền postJson qua URL params vì Expo Router tự decodeURIComponent làm hỏng
      // ký tự %2B / %2F / %3D trong chữ ký (Signature) của presigned URL MinIO/S3 (gây lỗi 403).
      // PostDetailScreen sẽ đọc bản gốc nguyên vẹn từ TanStack Query cache (FEED_QUERY_KEY) ở 0ms.
      moMan(router, {
        pathname: '/(protected)/post-detail',
        params: {
          postId: post.id,
        },
      });
    },
    [router],
  );

  const handleOpenAuthorProfile = useCallback(
    (post: FeedPostData) => {
      const authorId = post.authorId ?? post.author.id;
      if (!authorId) return;
      moMan(router, {
        pathname: '/(protected)/ho-so',
        params: { taiKhoanId: authorId },
      });
    },
    [router],
  );

  const overlays = (
    <>
      <CommentBottomSheet
        // Gắn mới theo bài để nháp và câu đang trả lời không dính sang bài khác.
        key={dangBinhLuan?.post.id}
        visible={Boolean(dangBinhLuan)}
        post={dangBinhLuan?.post ?? null}
        traLoiBanDau={dangBinhLuan?.traLoi}
        onClose={() => setDangBinhLuan(null)}
      />
      <PostOptionsSheet
        post={optionsPost}
        isSaved={optionsPost ? isSaved(optionsPost) : false}
        laBaiCuaToi={Boolean(optionsPost && coTheXoa(optionsPost))}
        onClose={() => setOptionsPost(null)}
        onNotInterested={handleNotInterested}
        onToggleSave={handleToggleSave}
        onReport={setBaiBaoCao}
        onCopyLink={handleCopyLink}
        onDelete={handleDeletePress}
      />
      <BaoCaoSheet
        doiTuong={baiBaoCao ? { loai: 'bai_viet', id: baiBaoCao.id } : null}
        onClose={() => setBaiBaoCao(null)}
        onQuayLai={() => {
          setOptionsPost(baiBaoCao);
          setBaiBaoCao(null);
        }}
        onDaGui={handleDaBaoCao}
      />
    </>
  );

  return {
    posts: postsWithSaved,
    moBinhLuan,
    listProps: {
      onActionPress: handleActionPress,
      onPostPress: handleOpenPostDetail,
      onImagePress: handleOpenPostDetail,
      onMorePress: setOptionsPost,
      onDeletePress: handleDeletePress,
      coTheXoa,
      onAuthorPress: handleOpenAuthorProfile,
    },
    overlays,
  };
}
