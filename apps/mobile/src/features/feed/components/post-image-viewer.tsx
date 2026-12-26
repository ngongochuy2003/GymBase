import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Animated, Modal, PanResponder, Pressable, Share, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/font-text';
import { ScrollView } from '@/components/ui/scroll';
import { isVideoUrl } from '@/shared/file';
import { palette } from '@/shared/theme/palette';
import { RemoteImage } from '@/shared/ui-kit';
import type { FeedPostData } from '../types';
import { PostVideoViewer, type VideoMenuOption } from './post-video-viewer';

const OVERLAY_WHITE = palette.light.onPrimary;
const OVERLAY_ACTIVE = palette.dark.primary;

export interface ImageMenuOption {
  id: string;
  label: string;
  onPress: () => void;
}

export interface PostImageViewerProps {
  visible: boolean;
  images: string[];
  initialIndex?: number;
  onClose(): void;
  /** Thông tin bài viết để hiển thị tác giả, nội dung và các nút tương tác trên overlay. */
  post?: FeedPostData | null;
  isLiked?: boolean;
  likeCount?: number;
  commentCount?: number;
  shareCount?: number;
  isSaved?: boolean;
  onLike?(): void;
  onComment?(): void;
  onShare?(): void;
  onToggleSave?(): void;
  onAuthorPress?(): void;
  onInterested?(): void;
  onNotInterested?(): void;
  onReport?(): void;
  onNotify?(message: string): void;
  /** Cho phép bổ sung thêm action vào popup 3 chấm của ảnh sau này. */
  extraImageMenuOptions?: ImageMenuOption[];
  /** Cho phép bổ sung thêm action vào menu 3 chấm của video sau này. */
  extraVideoMenuOptions?: VideoMenuOption[];
}

/**
 * Trình xem chi tiết ảnh & video toàn màn hình:
 * - Ảnh: chạm 1 lần để ẩn/hiện header, tiêu đề/nội dung và thanh action; dấu 3 chấm mở popup lựa chọn; hỗ trợ zoom & vuốt chuyển ảnh.
 * - Video: giao diện toàn màn hình kiểu Reels với action bên phải, tua ±5s khi dừng, tắt/bật tiếng, phóng to ẩn action và menu 3 chấm.
 */
export const PostImageViewer = memo(function PostImageViewer({
  visible,
  images,
  initialIndex = 0,
  onClose,
  post,
  isLiked = false,
  likeCount = 0,
  commentCount = 0,
  shareCount = 0,
  isSaved = false,
  onLike,
  onComment,
  onShare,
  onToggleSave,
  onAuthorPress,
  onInterested,
  onNotInterested,
  onReport,
  onNotify,
  extraImageMenuOptions = [],
  extraVideoMenuOptions = [],
}: PostImageViewerProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [zoomScale, setZoomScale] = useState(1);
  const [showOverlay, setShowOverlay] = useState(true);
  const [showImageMenu, setShowImageMenu] = useState(false);
  const [captionExpanded, setCaptionExpanded] = useState(false);
  const overlayOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (visible) {
      setCurrentIndex(Math.max(0, Math.min(initialIndex, Math.max(0, images.length - 1))));
      setZoomScale(1);
      setShowOverlay(true);
      setShowImageMenu(false);
      setCaptionExpanded(false);
      overlayOpacity.setValue(1);
    }
  }, [initialIndex, images.length, overlayOpacity, visible]);

  useEffect(() => {
    Animated.timing(overlayOpacity, {
      toValue: showOverlay ? 1 : 0,
      duration: 220,
      useNativeDriver: true,
    }).start();
  }, [overlayOpacity, showOverlay]);

  const currentUri = images[currentIndex];
  const isCurrentVideo = Boolean(currentUri && isVideoUrl(currentUri));

  const handleNext = useCallback(() => {
    if (currentIndex < images.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setZoomScale(1);
    } else {
      onClose();
    }
  }, [currentIndex, images.length, onClose]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
      setZoomScale(1);
    } else {
      onClose();
    }
  }, [currentIndex, onClose]);

  const handleZoomIn = () => {
    setZoomScale((prev) => Math.min(prev + 0.5, 3.5));
  };

  const handleZoomOut = () => {
    setZoomScale((prev) => Math.max(prev - 0.5, 1));
  };

  const handleShareImage = useCallback(() => {
    if (onShare) {
      onShare();
      return;
    }
    void Share.share({
      message: post?.content
        ? `${post.author.name}: ${post.content}`
        : 'Xem ảnh này trên GymBase',
    });
  }, [onShare, post]);

  const imageMenuOptions = useMemo<ImageMenuOption[]>(
    () => [
      {
        id: 'save-image',
        label: 'Lưu ảnh',
        onPress: () => {
          setShowImageMenu(false);
          if (onToggleSave) onToggleSave();
          else onNotify?.('Đã lưu ảnh');
        },
      },
      {
        id: 'copy-image',
        label: 'Sao chép ảnh',
        onPress: () => {
          setShowImageMenu(false);
          // TODO(IMAGE_COPY): bổ sung sao chép ảnh vào clipboard native.
          onNotify?.('Đã sao chép ảnh');
        },
      },
      {
        id: 'share-image',
        label: 'Chia sẻ',
        onPress: () => {
          setShowImageMenu(false);
          handleShareImage();
        },
      },
      {
        id: 'report-image',
        label: 'Báo cáo ảnh',
        onPress: () => {
          setShowImageMenu(false);
          if (onReport) onReport();
          else onNotify?.('Đã gửi báo cáo ảnh');
        },
      },
      {
        id: 'toggle-notifications',
        label: 'Bật thông báo',
        onPress: () => {
          setShowImageMenu(false);
          // TODO(IMAGE_NOTIF): nối API bật thông báo bài viết.
          onNotify?.('Đã bật thông báo cho bài viết này');
        },
      },
      ...extraImageMenuOptions,
    ],
    [extraImageMenuOptions, handleShareImage, onNotify, onReport, onToggleSave],
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, gestureState) => {
          if (zoomScale > 1.05 || isCurrentVideo) return false;
          return (
            Math.abs(gestureState.dx) > 20 &&
            Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.3
          );
        },
        onPanResponderRelease: (_evt, gestureState) => {
          if (zoomScale > 1.05 || isCurrentVideo) return;
          const isSwipeLeft = gestureState.dx < -50 || gestureState.vx < -0.3;
          const isSwipeRight = gestureState.dx > 50 || gestureState.vx > 0.3;

          if (isSwipeLeft) {
            handleNext();
          } else if (isSwipeRight) {
            handlePrev();
          }
        },
      }),
    [handleNext, handlePrev, isCurrentVideo, zoomScale],
  );

  if (!visible || !images || images.length === 0) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View
        testID="post-image-viewer-container"
        className="flex-1 bg-black"
        {...panResponder.panHandlers}
      >
        {isCurrentVideo && currentUri ? (
          <PostVideoViewer
            uri={currentUri}
            post={post}
            isLiked={isLiked}
            likeCount={likeCount}
            commentCount={commentCount}
            shareCount={shareCount}
            isSaved={isSaved}
            onClose={onClose}
            onLike={onLike}
            onComment={onComment}
            onShare={onShare}
            onToggleSave={onToggleSave}
            onAuthorPress={onAuthorPress}
            onInterested={onInterested}
            onNotInterested={onNotInterested}
            onReport={onReport}
            onNotify={onNotify}
            extraMenuOptions={extraVideoMenuOptions}
          />
        ) : (
          <View className="relative flex-1 bg-black">
            {/* Vùng hiển thị ảnh — chạm 1 lần để ẩn/hiện toàn bộ overlay */}
            <ScrollView
              testID="post-image-viewer-scrollview"
              className="flex-1"
              contentContainerClassName="flex-1 items-center justify-center"
              maximumZoomScale={4}
              minimumZoomScale={1}
              centerContent
              showsHorizontalScrollIndicator={false}
              showsVerticalScrollIndicator={false}
            >
              {currentUri ? (
                <Pressable
                  testID="post-image-viewer-tap-toggle"
                  accessibilityRole="button"
                  accessibilityLabel={
                    showOverlay ? 'Ẩn thông tin và nút tương tác' : 'Hiện thông tin và nút tương tác'
                  }
                  onPress={() => setShowOverlay((prev) => !prev)}
                  className="h-full w-full items-center justify-center"
                >
                  <View
                    testID="post-image-viewer-transform"
                    className="h-full w-full items-center justify-center"
                    style={{ transform: [{ scale: zoomScale }] }}
                  >
                    <RemoteImage
                      uri={currentUri}
                      accessibilityLabel={`Ảnh chi tiết ${currentIndex + 1}`}
                      style={{ width: '100%', height: '100%', backgroundColor: 'transparent' }}
                      resizeMode="contain"
                    />
                  </View>
                </Pressable>
              ) : null}
            </ScrollView>

            {/* Header trên cùng: X | Bộ đếm | Zoom & Dấu 3 chấm (fade mượt khi chạm vào ảnh) */}
            <Animated.View
              testID="post-image-viewer-top-overlay"
              pointerEvents={showOverlay ? 'box-none' : 'none'}
              accessibilityElementsHidden={!showOverlay}
              style={{ opacity: overlayOpacity }}
              className="absolute left-0 right-0 top-0 z-20 bg-black/45"
            >
              <SafeAreaView edges={['top', 'left', 'right']} pointerEvents="box-none">
                <View className="flex-row items-center justify-between px-4 py-2.5">
                  <Pressable
                    testID="post-image-viewer-close"
                    accessibilityRole="button"
                    accessibilityLabel="Đóng xem ảnh"
                    onPress={onClose}
                    hitSlop={12}
                    className="h-9 w-9 items-center justify-center rounded-full"
                  >
                    <Ionicons name="close" size={26} color={OVERLAY_WHITE} />
                  </Pressable>

                  <Text
                    testID="post-image-viewer-counter"
                    className="text-sm font-bold text-white"
                  >
                    {`${currentIndex + 1} / ${images.length}`}
                  </Text>

                  <View className="flex-row items-center gap-1.5">
                    <Pressable
                      testID="post-image-viewer-zoom-out"
                      accessibilityRole="button"
                      accessibilityLabel="Thu nhỏ ảnh"
                      onPress={handleZoomOut}
                      disabled={zoomScale <= 1}
                      hitSlop={8}
                      className={`h-9 w-9 items-center justify-center rounded-full ${
                        zoomScale <= 1 ? 'opacity-35' : ''
                      }`}
                    >
                      <Ionicons name="remove-circle-outline" size={22} color={OVERLAY_WHITE} />
                    </Pressable>

                    <Pressable
                      testID="post-image-viewer-zoom-in"
                      accessibilityRole="button"
                      accessibilityLabel="Phóng to ảnh"
                      onPress={handleZoomIn}
                      disabled={zoomScale >= 3.5}
                      hitSlop={8}
                      className={`h-9 w-9 items-center justify-center rounded-full ${
                        zoomScale >= 3.5 ? 'opacity-35' : ''
                      }`}
                    >
                      <Ionicons name="add-circle-outline" size={22} color={OVERLAY_WHITE} />
                    </Pressable>

                    <Pressable
                      testID="post-image-viewer-more"
                      accessibilityRole="button"
                      accessibilityLabel="Tùy chọn ảnh"
                      onPress={() => setShowImageMenu(true)}
                      hitSlop={10}
                      className="h-9 w-9 items-center justify-center rounded-full"
                    >
                      <Ionicons name="ellipsis-horizontal" size={24} color={OVERLAY_WHITE} />
                    </Pressable>
                  </View>
                </View>
              </SafeAreaView>
            </Animated.View>

            {/* Nút điều hướng ảnh trái / phải khi có nhiều ảnh (fade mượt cùng overlay) */}
            {images.length > 1 ? (
              <Animated.View
                pointerEvents={showOverlay ? 'box-none' : 'none'}
                accessibilityElementsHidden={!showOverlay}
                style={{ opacity: overlayOpacity }}
                className="absolute left-0 right-0 top-1/2 z-10 -mt-5 flex-row justify-between px-3"
              >
                <Pressable
                  testID="post-image-viewer-prev"
                  accessibilityRole="button"
                  accessibilityLabel="Ảnh trước"
                  onPress={handlePrev}
                  className="h-10 w-10 items-center justify-center rounded-full bg-black/50"
                >
                  <Ionicons name="chevron-back" size={24} color={OVERLAY_WHITE} />
                </Pressable>

                <Pressable
                  testID="post-image-viewer-next"
                  accessibilityRole="button"
                  accessibilityLabel="Ảnh kế tiếp"
                  onPress={handleNext}
                  className="h-10 w-10 items-center justify-center rounded-full bg-black/50"
                >
                  <Ionicons name="chevron-forward" size={24} color={OVERLAY_WHITE} />
                </Pressable>
              </Animated.View>
            ) : null}

            {/* Overlay dưới đáy: Tiêu đề / Tác giả, Nội dung và thanh Action (fade mượt khi chạm ảnh) */}
            <Animated.View
              testID="post-image-viewer-bottom-overlay"
              pointerEvents={showOverlay ? 'box-none' : 'none'}
              accessibilityElementsHidden={!showOverlay}
              style={{ opacity: overlayOpacity }}
              className="absolute bottom-0 left-0 right-0 z-20 bg-black/70"
            >
              <SafeAreaView edges={['bottom', 'left', 'right']} pointerEvents="box-none">
                <View className="px-4 pb-2 pt-3">
                  {post ? (
                    <View className="mb-3 gap-1">
                      <Pressable onPress={onAuthorPress}>
                        <Text className="text-[15px] font-bold text-white" numberOfLines={1}>
                          {post.author.name}
                        </Text>
                      </Pressable>

                      {post.timeLabel ? (
                        <View className="flex-row items-center gap-1.5">
                          <Text className="text-xs text-white/75">{post.timeLabel}</Text>
                          <Text className="text-xs text-white/75">·</Text>
                          <Ionicons name="globe-outline" size={12} color={OVERLAY_WHITE} />
                        </View>
                      ) : null}

                      {post.content ? (
                        <Pressable
                          onPress={() => setCaptionExpanded((prev) => !prev)}
                          className="mt-1"
                        >
                          <Text
                            className="text-sm leading-5 text-white/95"
                            numberOfLines={captionExpanded ? undefined : 2}
                          >
                            {post.content}
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : null}

                  <View className="flex-row items-center justify-between border-t border-white/15 pt-2.5">
                    <View className="flex-row items-center gap-6">
                      <Pressable
                        testID="post-image-viewer-like"
                        accessibilityRole="button"
                        accessibilityLabel="Thích bài viết"
                        onPress={onLike}
                        className="flex-row items-center gap-1.5 py-1"
                      >
                        <Ionicons
                          name={isLiked ? 'thumbs-up' : 'thumbs-up-outline'}
                          size={20}
                          color={isLiked ? OVERLAY_ACTIVE : OVERLAY_WHITE}
                        />
                        <Text className="text-sm font-medium text-white">{likeCount}</Text>
                      </Pressable>

                      <Pressable
                        testID="post-image-viewer-comment"
                        accessibilityRole="button"
                        accessibilityLabel="Bình luận bài viết"
                        onPress={onComment}
                        className="flex-row items-center gap-1.5 py-1"
                      >
                        <Ionicons name="chatbubble-outline" size={19} color={OVERLAY_WHITE} />
                        <Text className="text-sm font-medium text-white">{commentCount}</Text>
                      </Pressable>

                      <Pressable
                        testID="post-image-viewer-share"
                        accessibilityRole="button"
                        accessibilityLabel="Chia sẻ bài viết"
                        onPress={handleShareImage}
                        className="flex-row items-center gap-1.5 py-1"
                      >
                        <Ionicons name="arrow-redo-outline" size={20} color={OVERLAY_WHITE} />
                      </Pressable>
                    </View>

                    <Pressable
                      testID="post-image-viewer-save"
                      accessibilityRole="button"
                      accessibilityLabel={isSaved ? 'Bỏ lưu bài viết' : 'Lưu bài viết'}
                      onPress={onToggleSave}
                      className="p-1"
                    >
                      <Ionicons
                        name={isSaved ? 'bookmark' : 'bookmark-outline'}
                        size={20}
                        color={isSaved ? OVERLAY_ACTIVE : OVERLAY_WHITE}
                      />
                    </Pressable>
                  </View>
                </View>
              </SafeAreaView>
            </Animated.View>

            {/* Popup dấu 3 chấm cho Ảnh (Ảnh 5) */}
            <Modal
              visible={showImageMenu}
              transparent
              animationType="fade"
              onRequestClose={() => setShowImageMenu(false)}
            >
              <Pressable
                onPress={() => setShowImageMenu(false)}
                className="flex-1 justify-end bg-black/55 px-3 pb-6"
              >
                <Pressable className="gap-2.5">
                  <View className="overflow-hidden rounded-2xl bg-neutral-800/95">
                    {imageMenuOptions.map((opt, idx) => (
                      <Pressable
                        key={opt.id}
                        accessibilityRole="button"
                        accessibilityLabel={opt.label}
                        onPress={opt.onPress}
                        className={`items-center py-4 ${
                          idx > 0 ? 'border-t border-neutral-700/80' : ''
                        }`}
                      >
                        <Text className="text-base font-medium text-sky-400">{opt.label}</Text>
                      </Pressable>
                    ))}
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Hủy"
                    onPress={() => setShowImageMenu(false)}
                    className="items-center rounded-2xl bg-neutral-800/95 py-4"
                  >
                    <Text className="text-base font-bold text-sky-400">Hủy</Text>
                  </Pressable>
                </Pressable>
              </Pressable>
            </Modal>
          </View>
        )}
      </View>
    </Modal>
  );
});
