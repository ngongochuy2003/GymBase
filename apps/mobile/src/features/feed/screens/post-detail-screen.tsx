import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, PanResponder, View } from 'react-native';
import { ScrollView } from '@/components/ui/scroll';
import { Text } from '@/components/ui/font-text';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { cssInterop } from 'nativewind';
import { useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BaoCaoSheet } from '@/features/kiem-duyet';
import { useThemeColors } from '@/shared/theme/theme';
import { SubHeader } from '@/shared/ui-kit';
import { feedRepository, type FeedPageResult } from '../api/feed-api';
import { postActionTemplates } from '../config/feed-config';
import { FEED_QUERY_KEY, useToggleLikeMutation } from '../hooks/use-feed-posts';
import { useBaoCaoBinhLuan } from '../hooks/use-bao-cao-binh-luan';
import { usePostComments } from '../hooks/use-post-comments';
import { thongBaoLuu, useSavedPosts } from '../hooks/use-saved-posts';
import { useTuongTacBaiViet } from '../hooks/use-tuong-tac-bai-viet';
import type { FeedPostData } from '../types';
import { DanhSachBinhLuan } from '../components/danh-sach-binh-luan';
import { LoiThuLai } from '../components/loi-thu-lai';
import { PostCard, type PostCardAction } from '../components/post-card';
import { PostImageViewer } from '../components/post-image-viewer';

cssInterop(SafeAreaView, { className: 'style' });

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
 * - Danh sách bình luận nằm ngay dưới bài; viết hoặc trả lời thì mở bảng bình luận.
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
  const {
    data: fetchedPost,
    isLoading,
    error: loiTaiBai,
    refetch: taiLaiBai,
  } = useQuery({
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

  // Bình luận của bài
  const {
    data: comments,
    isLoading: dangTaiBinhLuan,
    isLoadingError: loiBinhLuanLanDau,
    error: loiBinhLuan,
    refetch: taiLaiBinhLuan,
  } = usePostComments(post?.id);
  const baoCaoBinhLuan = useBaoCaoBinhLuan();
  const { daBaoCao } = baoCaoBinhLuan;
  const binhLuanHien = useMemo(
    () => (comments ?? []).filter((c) => !daBaoCao.has(c.id)),
    [comments, daBaoCao],
  );
  const [dangBaoCao, setDangBaoCao] = useState(false);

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

  const baiViet = useMemo(() => (post ? [post] : []), [post]);
  const { listProps, moBinhLuan, overlays } = useTuongTacBaiViet(baiViet, handleBack);
  const laBaiCuaToi = Boolean(post && listProps.coTheXoa(post));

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

  const { onActionPress, onAuthorPress, onMorePress } = listProps;

  const handleToggleLike = useCallback(() => {
    if (!post) return;
    const initialLike = post.initialActive?.like ?? false;
    const currentLike = isLikedOverride !== undefined ? isLikedOverride : initialLike;
    setIsLikedOverride(!currentLike);
    toggleLike(post.id, { onError: () => setIsLikedOverride(currentLike) });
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
          ? isSaved(post)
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
          if (isLikeAction) handleToggleLike();
          else onActionPress(post.id, template.id);
        },
      };
    });
  }, [handleToggleLike, isLikedOverride, isSaved, onActionPress, post]);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'left', 'right', 'bottom']}>
      <View testID="post-detail-screen-container" className="flex-1" {...panResponder.panHandlers}>
        {/* Header với nút quay lại và tiêu đề giữ nguyên chuẩn giao diện */}
        <SubHeader
          title="Bài viết"
          onBack={handleBack}
          className="border-b border-border bg-card"
        />

        {post ? (
          <ScrollView
            testID="post-detail-scrollview"
            className="flex-1"
            showsVerticalScrollIndicator={false}
          >
            <PostCard
              author={post.author}
              timeLabel={post.timeLabel}
              publishedAt={post.publishedAt}
              content={post.content}
              imageUris={images}
              pendingUris={post.pendingUris}
              actions={actions}
              truncateContent={false} // Hiển thị toàn bộ nội dung, không cắt 100 ký tự
              imageLayout="stack" // Xếp dọc lần lượt từng ảnh từ trên xuống trong chi tiết bài viết
              onPressImage={handleImagePress}
              onPressAuthor={() => onAuthorPress(post)}
              onMorePress={() => onMorePress(post)}
            />
            <View testID="post-detail-comments" className="gap-[12px] px-[16px] py-[12px]">
              <Text className="text-[16px] font-bold text-foreground">Bình luận</Text>
              <DanhSachBinhLuan
                comments={binhLuanHien}
                isLoading={dangTaiBinhLuan}
                loi={loiBinhLuanLanDau ? loiBinhLuan : null}
                onThuLai={() => void taiLaiBinhLuan()}
                onReplyPress={(comment) => moBinhLuan(post, comment)}
                layTuyChon={baoCaoBinhLuan.layTuyChon}
              />
            </View>
          </ScrollView>
        ) : isLoading ? (
          <View
            testID="post-detail-loading"
            className="flex-1 items-center justify-center gap-[8px]"
          >
            <ActivityIndicator size="large" color={colors.primary} />
            <Text className="text-[14px] text-muted-foreground">Đang tải bài viết...</Text>
          </View>
        ) : loiTaiBai ? (
          <View className="flex-1 justify-center">
            <LoiThuLai loi={loiTaiBai} onThuLai={() => void taiLaiBai()} />
          </View>
        ) : (
          <View
            testID="post-detail-not-found"
            className="flex-1 items-center justify-center gap-[8px]"
          >
            <Text className="text-[16px] text-muted-foreground">Không tìm thấy bài viết này.</Text>
          </View>
        )}
      </View>

      {/* Các cửa sổ đặt ngoài khung nhận cử chỉ: vuốt trong trình xem ảnh không được làm thoát màn. */}
      {/* Modal xem chi tiết ảnh & video toàn màn hình */}
      <PostImageViewer
        visible={isViewerVisible}
        images={images}
        initialIndex={selectedImageIndex}
        onClose={() => setIsViewerVisible(false)}
        post={post}
        isLiked={
          isLikedOverride !== undefined ? isLikedOverride : (post?.initialActive?.like ?? false)
        }
        likeCount={(() => {
          const initialLike = post?.initialActive?.like ?? false;
          const currentLike = isLikedOverride !== undefined ? isLikedOverride : initialLike;
          const base = post?.counts?.like ?? 0;
          return base + (currentLike === initialLike ? 0 : currentLike ? 1 : -1);
        })()}
        commentCount={post?.counts?.comment ?? 0}
        shareCount={post?.counts?.share}
        isSaved={post ? isSaved(post) : false}
        onLike={handleToggleLike}
        onComment={() => {
          setIsViewerVisible(false);
          if (post) moBinhLuan(post);
        }}
        onToggleSave={async () => (post ? thongBaoLuu(await toggleSave(post)) : undefined)}
        onAuthorPress={() => {
          setIsViewerVisible(false);
          if (post) onAuthorPress(post);
        }}
        onReport={
          laBaiCuaToi
            ? undefined
            : () => {
                setIsViewerVisible(false);
                setDangBaoCao(true);
              }
        }
      />
      <BaoCaoSheet
        doiTuong={dangBaoCao && post ? { loai: 'bai_viet', id: post.id } : null}
        onClose={() => setDangBaoCao(false)}
        onQuayLai={() => {
          setDangBaoCao(false);
          setIsViewerVisible(true);
        }}
      />

      {baoCaoBinhLuan.overlays}
      {overlays}
    </SafeAreaView>
  );
}
