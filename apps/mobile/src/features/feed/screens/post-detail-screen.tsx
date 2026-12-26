import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, PanResponder, StyleSheet, View } from 'react-native';
import { ScrollView } from '@/components/ui/scroll';
import { Text } from '@/components/ui/font-text';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeColors } from '@/shared/theme/theme';
import { theme } from '@/shared/theme/tokens';
import { SubHeader, useToast } from '@/shared/ui-kit';
import { feedRepository, type FeedPageResult } from '../api/feed-api';
import { postActionTemplates } from '../config/feed-config';
import { FEED_QUERY_KEY, useToggleLikeMutation } from '../hooks/use-feed-posts';
import { useSavedPosts } from '../hooks/use-saved-posts';
import type { FeedPostData } from '../types';
import { CommentBottomSheet } from '../components/comment-bottom-sheet';
import { PostCard, type PostCardAction } from '../components/post-card';
import { PostImageViewer } from '../components/post-image-viewer';

export interface PostDetailScreenProps {
  initialPost?: FeedPostData;
  postId?: string;
  onBack?: () => void;
}

/**
 * Màn hình xem chi tiết bài viết:
 * - Tuân thủ chính xác token design (fontsize, color, padding) như màn trang chủ.
 * - Nội dung hiển thị đầy đủ (không cắt ngắn 100 ký tự).
 * - Danh sách ảnh xếp dọc lần lượt từ trên xuống cho người dùng cuộn xem giống trang chủ.
 * - Vuốt từ trái sang phải sẽ quay về màn hình trước (trang chủ).
 * - Nhấn vào từng ảnh sẽ mở trình xem ảnh chi tiết toàn màn hình (PostImageViewer).
 */
export function PostDetailScreen({
  initialPost: propInitialPost,
  postId: propPostId,
  onBack: propOnBack,
}: PostDetailScreenProps = {}) {
  const router = useRouter();
  const { colors } = useThemeColors();
  const searchParams = useLocalSearchParams<{ postId?: string; id?: string; postJson?: string }>();
  const queryClient = useQueryClient();

  const targetPostId = propPostId ?? searchParams.postId ?? searchParams.id;

  // 1. Phục hồi post từ param postJson nếu có
  const parsedPostFromJson = useMemo<FeedPostData | null>(() => {
    if (searchParams.postJson) {
      try {
        return JSON.parse(searchParams.postJson) as FeedPostData;
      } catch {
        return null;
      }
    }
    return null;
  }, [searchParams.postJson]);

  // 1. Tra cứu post từ TanStack Query cache của bảng tin (Feed) để hiển thị tức thì (0ms)
  // Ưu tiên cache trước postJson vì URL params của Expo Router có thể decode làm hỏng Signature của presigned URL.
  const cachedPost = useMemo<FeedPostData | null>(() => {
    if (propInitialPost) return propInitialPost;
    if (targetPostId) {
      const allQueries = queryClient.getQueriesData<InfiniteData<FeedPageResult>>({
        queryKey: FEED_QUERY_KEY,
      });
      for (const [, queryData] of allQueries) {
        if (!queryData?.pages) continue;
        for (const page of queryData.pages) {
          const found = page.posts.find((p) => p.id === targetPostId);
          if (found) return found;
        }
      }
    }
    if (parsedPostFromJson) return parsedPostFromJson;
    return null;
  }, [propInitialPost, parsedPostFromJson, targetPostId, queryClient]);

  // 2. Tự động đồng bộ bản mới nhất từ backend (dùng placeholderData để hiển thị 0ms từ cache
  // nhưng vẫn tự làm mới presigned URL nếu URL trong cache sắp hết hạn)
  const { data: fetchedPost, isLoading } = useQuery({
    queryKey: ['post-detail', targetPostId],
    queryFn: () => (targetPostId ? feedRepository.getPostById(targetPostId) : null),
    enabled: Boolean(targetPostId),
    placeholderData: cachedPost ?? undefined,
  });

  const post = fetchedPost ?? cachedPost ?? propInitialPost ?? parsedPostFromJson;

  // State quản lý tương tác like
  const [isLikedOverride, setIsLikedOverride] = useState<boolean | undefined>(undefined);
  const { mutate: toggleLike } = useToggleLikeMutation();
  const { isSaved, toggleSave } = useSavedPosts();
  const { toast, show: showToast } = useToast();

  // State quản lý bình luận
  const [isCommentVisible, setIsCommentVisible] = useState(false);

  // State quản lý trình xem chi tiết ảnh
  const [isViewerVisible, setIsViewerVisible] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);

  const handleBack = useCallback(() => {
    if (propOnBack) {
      propOnBack();
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(protected)/home');
    }
  }, [propOnBack, router]);

  // Nhận diện cử chỉ vuốt từ trái sang phải (swipe right) để quay về màn hình trước
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, gestureState) => {
          // Vuốt sang phải dx > 20 và góc vuốt ngang chiếm ưu thế
          return gestureState.dx > 20 && gestureState.dx > Math.abs(gestureState.dy) * 1.3;
        },
        onPanResponderRelease: (_evt, gestureState) => {
          if (gestureState.dx > 60 || gestureState.vx > 0.3) {
            handleBack();
          }
        },
      }),
    [handleBack],
  );

  const images = useMemo(() => {
    if (!post) return [];
    if (post.imageUris && post.imageUris.length > 0) {
      return post.imageUris.filter(Boolean);
    }
    if (post.imageUri) {
      return [post.imageUri];
    }
    return [];
  }, [post]);

  const handleImagePress = useCallback((index: number) => {
    setSelectedImageIndex(index);
    setIsViewerVisible(true);
  }, []);

  const handleOpenAuthorProfile = useCallback(() => {
    if (!post) return;
    const authorId = post.authorId ?? post.author.id;
    if (!authorId) return;
    router.push({
      pathname: '/(protected)/ho-so',
      params: { taiKhoanId: authorId },
    });
  }, [post, router]);

  const handleToggleLike = useCallback(() => {
    if (!post) return;
    const initialLike = post.initialActive?.like ?? false;
    const currentLike = isLikedOverride !== undefined ? isLikedOverride : initialLike;
    setIsLikedOverride(!currentLike);
    toggleLike(post.id);
  }, [isLikedOverride, post, toggleLike]);

  const actions = useMemo<PostCardAction[]>(() => {
    if (!post) return [];
    return postActionTemplates.map((template) => {
      const initial = post.initialActive?.[template.id] ?? false;
      const isLikeAction = template.id === 'like';
      const isSaveAction = template.id === 'save';

      const active = isLikeAction
        ? isLikedOverride !== undefined
          ? isLikedOverride
          : initial
        : isSaveAction
          ? isSaved(post.id)
          : initial;

      const base = post.counts?.[template.id];
      const count =
        template.showCount && base !== undefined
          ? base + (active === initial ? 0 : active ? 1 : -1)
          : undefined;

      return {
        id: template.id,
        icon: template.icon,
        activeIcon: template.activeIcon,
        align: template.align,
        active,
        count,
        onPress: () => {
          if (isLikeAction) {
            handleToggleLike();
          } else if (isSaveAction) {
            void toggleSave(post.id);
          } else if (template.id === 'comment') {
            setIsCommentVisible(true);
          }
        },
      };
    });
  }, [handleToggleLike, isLikedOverride, isSaved, post, toggleSave]);

  return (
    <SafeAreaView
      style={[styles.root, { backgroundColor: colors.background }]}
      edges={['top', 'left', 'right', 'bottom']}
    >
      <View
        testID="post-detail-screen-container"
        style={styles.container}
        {...panResponder.panHandlers}
      >
        {/* Header với nút quay lại và tiêu đề giữ nguyên chuẩn giao diện */}
        <SubHeader
          title="Bài viết"
          onBack={handleBack}
          style={[
            styles.subHeader,
            { borderBottomColor: colors.border, backgroundColor: colors.surface },
          ]}
        />

        {post ? (
          <ScrollView
            testID="post-detail-scrollview"
            style={styles.scrollArea}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <PostCard
              author={post.author}
              timeLabel={post.timeLabel}
              content={post.content}
              imageUris={images}
              actions={actions}
              truncateContent={false} // Hiển thị toàn bộ nội dung, không cắt 100 ký tự
              imageLayout="stack" // Xếp dọc lần lượt từng ảnh từ trên xuống trong chi tiết bài viết
              onPressImage={handleImagePress}
              onPressAuthor={handleOpenAuthorProfile}
            />
          </ScrollView>
        ) : isLoading ? (
          <View testID="post-detail-loading" style={styles.centered}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.loadingText, { color: colors.muted }]}>Đang tải bài viết...</Text>
          </View>
        ) : (
          <View testID="post-detail-not-found" style={styles.centered}>
            <Text style={[styles.notFoundText, { color: colors.muted }]}>
              Không tìm thấy bài viết này.
            </Text>
          </View>
        )}

        {/* Modal xem chi tiết ảnh & video toàn màn hình */}
        <PostImageViewer
          visible={isViewerVisible}
          images={images}
          initialIndex={selectedImageIndex}
          onClose={() => setIsViewerVisible(false)}
          post={post}
          isLiked={
            isLikedOverride !== undefined
              ? isLikedOverride
              : (post?.initialActive?.like ?? false)
          }
          likeCount={
            (() => {
              const initialLike = post?.initialActive?.like ?? false;
              const currentLike = isLikedOverride !== undefined ? isLikedOverride : initialLike;
              const base = post?.counts?.like ?? 0;
              return base + (currentLike === initialLike ? 0 : currentLike ? 1 : -1);
            })()
          }
          commentCount={post?.counts?.comment ?? 0}
          shareCount={post?.counts?.share ?? 0}
          isSaved={post ? isSaved(post.id) : false}
          onLike={handleToggleLike}
          onComment={() => {
            setIsViewerVisible(false);
            setIsCommentVisible(true);
          }}
          onToggleSave={() => {
            if (!post) return;
            const nextSaved = !isSaved(post.id);
            void toggleSave(post.id);
            showToast(nextSaved ? 'Đã lưu bài viết' : 'Đã bỏ lưu bài viết');
          }}
          onAuthorPress={() => {
            setIsViewerVisible(false);
            handleOpenAuthorProfile();
          }}
          onNotify={showToast}
        />

        {/* Modal bình luận dạng BottomSheet */}
        <CommentBottomSheet
          visible={isCommentVisible}
          post={post}
          onClose={() => setIsCommentVisible(false)}
        />
        {toast}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  container: {
    flex: 1,
  },
  subHeader: {
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.card,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 0,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  loadingText: {
    color: theme.colors.muted,
    fontSize: theme.font.size.sm,
  },
  notFoundText: {
    color: theme.colors.muted,
    fontSize: theme.font.size.md,
  },
});
