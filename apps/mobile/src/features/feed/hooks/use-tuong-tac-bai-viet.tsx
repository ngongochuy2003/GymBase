import { useCallback, useMemo, useState } from 'react';
import { Alert, Platform } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { getMobClient } from '@/core/api/mobile-client';
import { useSession } from '@/core/auth/session';
import { BaoCaoSheet } from '@/features/kiem-duyet';
import { useToast } from '@/shared/ui-kit';
import { resolveMediaUrl } from '../api/feed-api';
import { CommentBottomSheet } from '../components/comment-bottom-sheet';
import { PostOptionsSheet } from '../components/post-options-sheet';
import type { FeedPostData } from '../types';
import { copyPostLink } from '../utils/post-actions';
import { useDeletePostMutation, useToggleLikeMutation } from './use-feed-posts';
import { useSavedPosts } from './use-saved-posts';

/**
 * Tương tác trên một danh sách bài viết (thích, lưu, bình luận, chia sẻ, ẩn, xóa, báo cáo), dùng chung cho bảng tin và
 * kết quả tìm kiếm. Trả `posts` đã bỏ bài vừa ẩn, `listProps` cho `PostList` và `overlays` để vẽ cạnh danh sách.
 */
export function useTuongTacBaiViet(posts: FeedPostData[]) {
  const router = useRouter();
  const { user } = useSession();
  const { toast, show: showToast } = useToast();
  const { mutate: toggleLike } = useToggleLikeMutation();
  const deletePostMutation = useDeletePostMutation();
  const [baiBaoCao, setBaiBaoCao] = useState<FeedPostData | null>(null);
  const { isSaved, toggleSave } = useSavedPosts();

  const [hiddenPostIds, setHiddenPostIds] = useState<Set<string>>(() => new Set());
  const [activeCommentPost, setActiveCommentPost] = useState<FeedPostData | null>(null);
  const [optionsPost, setOptionsPost] = useState<FeedPostData | null>(null);

  const postsWithSaved = useMemo(() => {
    return posts
      .filter((post) => !hiddenPostIds.has(post.id))
      .map((post) => ({
        ...post,
        initialActive: {
          ...post.initialActive,
          save: isSaved(post.id),
        },
      }));
  }, [hiddenPostIds, isSaved, posts]);

  const handleToggleSave = useCallback(
    (postId: string) => {
      const nextSaved = !isSaved(postId);
      void toggleSave(postId);
      showToast(nextSaved ? 'Đã lưu bài viết' : 'Đã bỏ lưu bài viết');
    },
    [isSaved, showToast, toggleSave],
  );

  const handleCopyLink = useCallback(
    (post: FeedPostData) => {
      void copyPostLink(post.id)
        .then((mode) => {
          if (mode === 'copied') {
            showToast('Đã sao chép liên kết');
          }
        })
        .catch(() => {
          showToast('Không thể sao chép liên kết');
        });
    },
    [showToast],
  );

  const handleActionPress = useCallback(
    (postId: string, actionId: string) => {
      if (actionId === 'like') {
        toggleLike(postId);
      } else if (actionId === 'save') {
        handleToggleSave(postId);
      } else if (actionId === 'comment') {
        const targetPost = postsWithSaved.find((p) => p.id === postId);
        if (targetPost) {
          setActiveCommentPost(targetPost);
        }
      } else if (actionId === 'share') {
        const targetPost = postsWithSaved.find((p) => p.id === postId);
        if (targetPost) {
          handleCopyLink(targetPost);
        }
      }
    },
    [handleCopyLink, handleToggleSave, postsWithSaved, toggleLike],
  );

  const handleInterested = useCallback(
    (_post: FeedPostData) => {
      // TODO(QUAN_TAM_BAI_VIET): Gửi tín hiệu quan tâm lên backend khi có API gợi ý bảng tin.
      showToast('Chúng tôi sẽ hiển thị nhiều bài viết tương tự hơn');
    },
    [showToast],
  );

  const handleNotInterested = useCallback(
    (post: FeedPostData) => {
      setHiddenPostIds((prev) => {
        const next = new Set(prev);
        next.add(post.id);
        return next;
      });
      showToast('Đã ẩn bài viết khỏi bảng tin');
    },
    [showToast],
  );

  // Gửi xong thì ẩn bài ngay; các lần tải sau server đã lọc bài người này báo cáo.
  const handleDaBaoCao = useCallback(() => {
    if (!baiBaoCao) return;
    setHiddenPostIds((prev) => new Set(prev).add(baiBaoCao.id));
  }, [baiBaoCao]);

  const executeDeletePost = useCallback(
    (post: FeedPostData) => {
      const currentUserId = user?.id;
      const isOwner = Boolean(currentUserId && post.authorId && currentUserId === post.authorId);
      if (!isOwner) {
        setHiddenPostIds((prev) => {
          const next = new Set(prev);
          next.add(post.id);
          return next;
        });
        showToast('Đã ẩn bài viết');
        return;
      }

      deletePostMutation.mutate(post.id, {
        onSuccess: () => {
          setHiddenPostIds((prev) => new Set(prev).add(post.id));
          showToast('Đã xóa bài viết');
        },
        onError: () => {
          showToast('Không thể xóa bài viết. Vui lòng thử lại.');
        },
      });
    },
    [deletePostMutation, showToast, user],
  );

  const handleDeletePress = useCallback(
    (post: FeedPostData) => {
      const currentUserId = user?.id;
      const isOwner = Boolean(currentUserId && post.authorId && currentUserId === post.authorId);
      const title = isOwner ? 'Xóa bài viết' : 'Ẩn bài viết';
      const message = isOwner
        ? 'Bạn có chắc chắn muốn xóa bài viết này không?'
        : 'Bạn muốn ẩn bài viết này khỏi bảng tin?';

      if (Platform.OS === 'web') {
        const confirmFn = globalThis.confirm;
        if (typeof confirmFn !== 'function' || confirmFn(message)) {
          executeDeletePost(post);
        }
        return;
      }

      Alert.alert(title, message, [
        { text: 'Hủy', style: 'cancel' },
        {
          text: isOwner ? 'Xóa' : 'Ẩn',
          style: 'destructive',
          onPress: () => executeDeletePost(post),
        },
      ]);
    },
    [executeDeletePost, user],
  );

  const handleOpenPostDetail = useCallback(
    (post: FeedPostData) => {
      // Không truyền postJson qua URL params vì Expo Router tự decodeURIComponent làm hỏng
      // ký tự %2B / %2F / %3D trong chữ ký (Signature) của presigned URL MinIO/S3 (gây lỗi 403).
      // PostDetailScreen sẽ đọc bản gốc nguyên vẹn từ TanStack Query cache (FEED_QUERY_KEY) ở 0ms.
      router.push({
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
      router.push({
        pathname: '/(protected)/ho-so',
        params: { taiKhoanId: authorId },
      });
    },
    [router],
  );

  const cachedAvatarUri = useMemo(() => {
    if (!user) return undefined;
    const userPost = posts.find(
      (p) =>
        p.author.avatarUri &&
        ((p.authorId && p.authorId === user.id) || p.author.name === user.ho_ten),
    );
    return userPost?.author.avatarUri;
  }, [posts, user]);

  const isMinhLeFallback = Boolean(
    !cachedAvatarUri &&
    (user?.email?.toLowerCase().includes('tuanminh30042005') ||
      user?.id === '01a1d5ef-6706-74df-bfc8-0f150d22cad2'),
  );

  const { data: fetchedAvatarUrl } = useQuery({
    queryKey: ['user-avatar-url', user?.id],
    enabled: isMinhLeFallback,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data } = await getMobClient().get<{ url?: string }>(
        '/files/f7c8dabf-aa78-45af-833c-6884551708e1/url',
      );
      return resolveMediaUrl(data?.url);
    },
  });

  const avatarUri = cachedAvatarUri ?? fetchedAvatarUrl;

  const overlays = (
    <>
      <CommentBottomSheet
        visible={Boolean(activeCommentPost)}
        post={activeCommentPost}
        onClose={() => setActiveCommentPost(null)}
        currentUserAvatar={avatarUri}
      />
      <PostOptionsSheet
        post={optionsPost}
        isSaved={optionsPost ? isSaved(optionsPost.id) : false}
        coTheBaoCao={!optionsPost?.authorId || optionsPost.authorId !== user?.id}
        onClose={() => setOptionsPost(null)}
        onInterested={handleInterested}
        onNotInterested={handleNotInterested}
        onToggleSave={(post) => handleToggleSave(post.id)}
        onReport={setBaiBaoCao}
        onCopyLink={handleCopyLink}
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
      {toast}
    </>
  );

  return {
    posts: postsWithSaved,
    listProps: {
      onActionPress: handleActionPress,
      onPostPress: handleOpenPostDetail,
      onImagePress: handleOpenPostDetail,
      onMorePress: setOptionsPost,
      onDeletePress: handleDeletePress,
      onAuthorPress: handleOpenAuthorProfile,
    },
    overlays,
  };
}
