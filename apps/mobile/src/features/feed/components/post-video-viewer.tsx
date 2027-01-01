import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Animated, Modal, Pressable, Share, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/font-text';
import { resolveMediaUrl } from '@/core/config/api-origin';
import { palette } from '@/shared/theme/palette';
import { RemoteImage } from '@/shared/ui-kit';
import type { FeedPostData } from '../types';
import { noiDungChiaSe } from '../utils/post-actions';
import { NhanThoiGian } from './nhan-thoi-gian';

const OVERLAY_WHITE = palette.light.onPrimary;
const OVERLAY_ACTIVE = palette.dark.primary;
const OVERLAY_MUTED = palette.dark.muted;

const TEXT_SHADOW_STYLE = {
  textShadowColor: 'rgba(0, 0, 0, 0.75)',
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 3,
} as const;

export interface VideoMenuOption {
  id: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  hasArrow?: boolean;
  onPress: () => void;
}

export interface PostVideoViewerProps {
  uri: string;
  post?: FeedPostData | null;
  isLiked?: boolean;
  likeCount?: number;
  commentCount?: number;
  shareCount?: number;
  isSaved?: boolean;
  onClose(): void;
  onLike?(): void;
  onComment?(): void;
  onShare?(): void;
  onToggleSave?(): void;
  onAuthorPress?(): void;
  onNotInterested?(): void;
  onReport?(): void;
  /** Cho phép bổ sung thêm lựa chọn vào menu 3 chấm sau này. */
  extraMenuOptions?: VideoMenuOption[];
}

function formatSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function formatCompactCount(count?: number): string {
  if (count === undefined || count === null) return '0';
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1).replace('.', ',')}K`;
  }
  return String(count);
}

/**
 * Trình xem chi tiết video toàn màn hình kiểu Reels:
 * - Tỷ lệ khung hình video luôn giữ nguyên (`contain`), không tự ý phóng to/cắt xén.
 * - Tác giả, nội dung và các nút tương tác hiển thị trực tiếp trên video (nền trong suốt, không che mờ video).
 * - Dấu 3 chấm nằm thẳng cột với cột action bên phải; hàng thời gian + loa + mở rộng + 3 chấm nằm phía trên thanh tiến độ ở dưới cùng.
 * - Khi dừng video: cụm tua ngược 5s / phát / tua tiếp 5s và thanh điều khiển dưới cùng hiện mượt mà, không bị ẩn đi.
 * - Chuyển động ẩn/hiện các action dùng Animated.timing fade mượt mà.
 */
export const PostVideoViewer = memo(function PostVideoViewer({
  uri,
  post,
  isLiked = false,
  likeCount = 0,
  commentCount = 0,
  shareCount,
  isSaved = false,
  onClose,
  onLike,
  onComment,
  onShare,
  onToggleSave,
  onAuthorPress,
  onNotInterested,
  onReport,
  extraMenuOptions = [],
}: PostVideoViewerProps) {
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [captionExpanded, setCaptionExpanded] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const chromeOpacity = useRef(new Animated.Value(1)).current;
  const collapseOpacity = useRef(new Animated.Value(0)).current;
  const centerControlsOpacity = useRef(new Animated.Value(0)).current;

  const resolvedUri = useMemo(() => resolveMediaUrl(uri) ?? uri, [uri]);

  const player = useVideoPlayer(resolvedUri, (p) => {
    p.loop = true;
    p.muted = false;
    try {
      p.play();
    } catch {
      // Bỏ qua nếu môi trường test không hỗ trợ play native
    }
  });

  useEffect(() => {
    Animated.parallel([
      Animated.timing(chromeOpacity, {
        toValue: isExpanded ? 0 : 1,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.timing(collapseOpacity, {
        toValue: isExpanded ? 1 : 0,
        duration: 240,
        useNativeDriver: true,
      }),
    ]).start();
  }, [chromeOpacity, collapseOpacity, isExpanded]);

  useEffect(() => {
    Animated.timing(centerControlsOpacity, {
      toValue: !isPlaying && !isExpanded ? 1 : 0,
      duration: 240,
      useNativeDriver: true,
    }).start();
  }, [centerControlsOpacity, isExpanded, isPlaying]);

  // Khi video đang phát (0), cụm avatar/tên/nội dung trượt xuống sát thanh tiến độ;
  // khi dừng video (1), trượt mượt lên trên để nhường chỗ cho hàng thời gian + loa + mở rộng.
  const authorInfoTranslateY = useMemo(
    () =>
      centerControlsOpacity.interpolate({
        inputRange: [0, 1],
        outputRange: [32, 0],
      }),
    [centerControlsOpacity],
  );

  useEffect(() => {
    if (!player) return;

    const playSub = player.addListener?.(
      'playingChange',
      ({ isPlaying: playing }: { isPlaying: boolean }) => {
        setIsPlaying(playing);
      },
    );
    const muteSub = player.addListener?.('mutedChange', ({ muted }: { muted: boolean }) => {
      setIsMuted(muted);
    });

    const timer = setInterval(() => {
      try {
        if (typeof player.currentTime === 'number') setCurrentTime(player.currentTime);
        if (typeof player.duration === 'number' && player.duration > 0) setDuration(player.duration);
      } catch {
        // Fallback môi trường test
      }
    }, 300);

    return () => {
      clearInterval(timer);
      playSub?.remove?.();
      muteSub?.remove?.();
    };
  }, [player]);

  const togglePlay = useCallback(() => {
    if (!player) {
      setIsPlaying((prev) => !prev);
      return;
    }
    try {
      if (isPlaying) {
        player.pause();
        setIsPlaying(false);
      } else {
        player.play();
        setIsPlaying(true);
      }
    } catch {
      setIsPlaying((prev) => !prev);
    }
  }, [isPlaying, player]);

  const seekBy = useCallback(
    (deltaSeconds: number) => {
      const nextTime = Math.max(
        0,
        duration > 0 ? Math.min(duration, currentTime + deltaSeconds) : currentTime + deltaSeconds,
      );
      setCurrentTime(nextTime);
      if (!player) return;
      try {
        if (typeof player.seekBy === 'function') {
          player.seekBy(deltaSeconds);
        } else {
          player.currentTime = nextTime;
        }
      } catch {
        // Fallback môi trường test
      }
    },
    [currentTime, duration, player],
  );

  const toggleMute = useCallback(() => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (!player) return;
    try {
      player.muted = nextMuted;
    } catch {
      // Fallback
    }
  }, [isMuted, player]);

  const handleShare = useCallback(() => {
    if (onShare) {
      onShare();
      return;
    }
    void Share.share({ message: noiDungChiaSe(post, 'Xem video này trên GymBase') });
  }, [onShare, post]);

  const menuGroups: VideoMenuOption[][] = useMemo(() => {
    const chon = (viec: () => void) => () => {
      setShowMenu(false);
      viec();
    };
    const phanHoi: VideoMenuOption[] = [
      ...(onNotInterested
        ? [
            {
              id: 'not-interested',
              label: 'Không quan tâm',
              icon: 'remove-circle-outline' as const,
              onPress: chon(onNotInterested),
            },
          ]
        : []),
    ];
    const thaoTac: VideoMenuOption[] = [
      ...(onToggleSave
        ? [
            {
              id: 'save',
              label: isSaved ? 'Bỏ lưu thước phim' : 'Lưu thước phim',
              icon: isSaved ? ('bookmark' as const) : ('bookmark-outline' as const),
              onPress: chon(onToggleSave),
            },
          ]
        : []),
      ...(onReport
        ? [
            {
              id: 'report',
              label: 'Báo cáo thước phim',
              icon: 'alert-circle-outline' as const,
              onPress: chon(onReport),
            },
          ]
        : []),
      ...extraMenuOptions,
    ];
    const khac: VideoMenuOption[] = [
      {
        id: 'more-options',
        label: 'Lựa chọn khác',
        icon: 'ellipsis-horizontal',
        hasArrow: true,
        onPress: chon(handleShare),
      },
    ];
    return [phanHoi, thaoTac, khac].filter((nhom) => nhom.length > 0);
  }, [
    extraMenuOptions,
    handleShare,
    isSaved,
    onNotInterested,
    onReport,
    onToggleSave,
  ]);

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const authorName = post?.author.name ?? 'GymBase';
  const authorInitial = authorName.trim().charAt(0).toUpperCase() || 'G';
  const showCenterControls = !isPlaying && !isExpanded;

  return (
    <View testID="post-video-viewer-container" className="relative flex-1 bg-black">
      {/* Khung Video giữ nguyên tỷ lệ khung hình gốc trên điện thoại */}
      <VideoView
        player={player}
        style={{ width: '100%', height: '100%' }}
        contentFit="contain"
        nativeControls={false}
      />

      {/* Lớp chạm toàn màn hình để tạm dừng / phát tiếp */}
      <Pressable
        testID="post-video-viewer-tap"
        accessibilityRole="button"
        accessibilityLabel={isPlaying ? 'Tạm dừng video' : 'Phát video'}
        onPress={togglePlay}
        className="absolute inset-0"
      />

      {/* Cụm điều khiển giữa màn hình khi đang dừng: Tua ngược 5s | Phát | Tua tiếp 5s (fade mượt) */}
      <Animated.View
        testID="post-video-viewer-center-controls"
        pointerEvents={showCenterControls ? 'box-none' : 'none'}
        accessibilityElementsHidden={!showCenterControls}
        style={{ opacity: centerControlsOpacity }}
        className="absolute inset-0 z-10 flex-row items-center justify-center gap-7"
      >
        <Pressable
          testID="post-video-viewer-rewind-5"
          accessibilityRole="button"
          accessibilityLabel="Tua ngược 5 giây"
          onPress={() => seekBy(-5)}
          className="h-12 w-12 items-center justify-center rounded-full bg-black/55"
        >
          <View className="items-center justify-center">
            <Ionicons
              name="refresh-outline"
              size={24}
              color={OVERLAY_WHITE}
              style={{ transform: [{ scaleX: -1 }] }}
            />
            <Text className="absolute text-[9px] font-bold text-white">5</Text>
          </View>
        </Pressable>

        <Pressable
          testID="post-video-viewer-play"
          accessibilityRole="button"
          accessibilityLabel="Phát video"
          onPress={togglePlay}
          className="h-16 w-16 items-center justify-center rounded-full bg-black/65"
        >
          <Ionicons name="play" size={30} color={OVERLAY_WHITE} style={{ marginLeft: 3 }} />
        </Pressable>

        <Pressable
          testID="post-video-viewer-forward-5"
          accessibilityRole="button"
          accessibilityLabel="Tua tiếp 5 giây"
          onPress={() => seekBy(5)}
          className="h-12 w-12 items-center justify-center rounded-full bg-black/55"
        >
          <View className="items-center justify-center">
            <Ionicons name="refresh-outline" size={24} color={OVERLAY_WHITE} />
            <Text className="absolute text-[9px] font-bold text-white">5</Text>
          </View>
        </Pressable>
      </Animated.View>

      {/* Toàn bộ overlay điều khiển (Header + Cột action phải + Thông tin + Footer) — fade mượt khi mở rộng/thu nhỏ */}
      <Animated.View
        testID="post-video-viewer-chrome"
        pointerEvents={isExpanded ? 'none' : 'box-none'}
        accessibilityElementsHidden={isExpanded}
        style={{ opacity: chromeOpacity }}
        className="absolute inset-0 z-20 justify-between"
      >
        {/* Header trên cùng trong suốt */}
        <SafeAreaView edges={['top', 'left', 'right']} pointerEvents="box-none">
          <View className="flex-row items-center justify-between px-4 py-2">
            <View className="flex-row items-center gap-2">
              <Pressable
                testID="post-image-viewer-close"
                accessibilityRole="button"
                accessibilityLabel="Đóng xem video"
                onPress={onClose}
                hitSlop={12}
                className="h-10 w-10 items-center justify-center rounded-full"
              >
                <Ionicons name="close" size={26} color={OVERLAY_WHITE} style={TEXT_SHADOW_STYLE} />
              </Pressable>
              <Text className="text-lg font-bold text-white" style={TEXT_SHADOW_STYLE}>
                Video
              </Text>
            </View>

            <Pressable
              testID="post-video-viewer-header-more"
              accessibilityRole="button"
              accessibilityLabel="Tùy chọn video"
              onPress={() => setShowMenu(true)}
              hitSlop={10}
              className="h-10 w-10 items-center justify-center rounded-full"
            >
              <Ionicons
                name="ellipsis-horizontal-circle-outline"
                size={26}
                color={OVERLAY_WHITE}
                style={TEXT_SHADOW_STYLE}
              />
            </Pressable>
          </View>
        </SafeAreaView>

        {/* Phần dưới đáy hoàn toàn trong suốt phủ lên video */}
        <SafeAreaView edges={['bottom', 'left', 'right']} pointerEvents="box-none">
          <View className="px-4 pb-2" pointerEvents="box-none">
            {/* Hàng trên thanh footer: Thông tin tác giả & nội dung (trái) + Cột action (phải) */}
            <View className="flex-row items-end justify-between" pointerEvents="box-none">
              {/* Tác giả & nội dung trực tiếp trên video — trượt mượt xuống/lên theo hàng thời gian */}
              <Animated.View
                testID="post-video-viewer-author-info"
                style={{ transform: [{ translateY: authorInfoTranslateY }] }}
                className="mr-3 flex-1 pb-2"
                pointerEvents="box-none"
              >
                {post ? (
                  <>
                    <View className="flex-row items-center gap-2.5">
                      <Pressable
                        onPress={onAuthorPress}
                        className="h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-white/60 bg-neutral-700"
                      >
                        {post.author.avatarUri ? (
                          <RemoteImage
                            uri={post.author.avatarUri}
                            circle
                            style={{ width: 36, height: 36, borderRadius: 18 }}
                          />
                        ) : (
                          <Text className="text-xs font-bold text-white">{authorInitial}</Text>
                        )}
                      </Pressable>
                      <Pressable onPress={onAuthorPress} className="shrink">
                        <Text
                          className="text-sm font-bold text-white"
                          style={TEXT_SHADOW_STYLE}
                          numberOfLines={1}
                        >
                          {authorName}
                        </Text>
                        {post.publishedAt || post.timeLabel ? (
                          <NhanThoiGian
                            iso={post.publishedAt}
                            duPhong={post.timeLabel}
                            className="text-[11px] text-white/90"
                            style={TEXT_SHADOW_STYLE}
                            numberOfLines={1}
                          />
                        ) : null}
                      </Pressable>
                    </View>

                    {post.content ? (
                      <Pressable onPress={() => setCaptionExpanded((p) => !p)} className="mt-2">
                        <Text
                          className="text-[13px] leading-5 text-white"
                          style={TEXT_SHADOW_STYLE}
                          numberOfLines={captionExpanded ? undefined : 2}
                        >
                          {post.content}
                        </Text>
                      </Pressable>
                    ) : null}
                  </>
                ) : null}
              </Animated.View>

              {/* Cột action bên phải (cùng trục thẳng đứng w-11 với dấu 3 chấm bên dưới) */}
              <View
                testID="post-video-viewer-right-actions"
                className="w-11 items-center gap-5 pb-3"
              >
                <Pressable
                  testID="post-video-viewer-like"
                  accessibilityRole="button"
                  accessibilityLabel="Thích video"
                  onPress={onLike}
                  className="items-center gap-1"
                >
                  <Ionicons
                    name={isLiked ? 'thumbs-up' : 'thumbs-up-outline'}
                    size={28}
                    color={isLiked ? OVERLAY_ACTIVE : OVERLAY_WHITE}
                    style={TEXT_SHADOW_STYLE}
                  />
                  <Text className="text-xs font-semibold text-white" style={TEXT_SHADOW_STYLE}>
                    {formatCompactCount(likeCount)}
                  </Text>
                </Pressable>

                <Pressable
                  testID="post-video-viewer-comment"
                  accessibilityRole="button"
                  accessibilityLabel="Bình luận video"
                  onPress={onComment}
                  className="items-center gap-1"
                >
                  <Ionicons
                    name="chatbubble-outline"
                    size={27}
                    color={OVERLAY_WHITE}
                    style={TEXT_SHADOW_STYLE}
                  />
                  <Text className="text-xs font-semibold text-white" style={TEXT_SHADOW_STYLE}>
                    {formatCompactCount(commentCount)}
                  </Text>
                </Pressable>

                <Pressable
                  testID="post-video-viewer-share"
                  accessibilityRole="button"
                  accessibilityLabel="Chia sẻ video"
                  onPress={handleShare}
                  className="items-center gap-1"
                >
                  <Ionicons
                    name="arrow-redo-outline"
                    size={28}
                    color={OVERLAY_WHITE}
                    style={TEXT_SHADOW_STYLE}
                  />
                  {shareCount === undefined ? null : (
                    <Text className="text-xs font-semibold text-white" style={TEXT_SHADOW_STYLE}>
                      {formatCompactCount(shareCount)}
                    </Text>
                  )}
                </Pressable>

                <Pressable
                  testID="post-video-viewer-save"
                  accessibilityRole="button"
                  accessibilityLabel={isSaved ? 'Bỏ lưu video' : 'Lưu video'}
                  onPress={onToggleSave}
                  className="items-center gap-1"
                >
                  <Ionicons
                    name={isSaved ? 'bookmark' : 'bookmark-outline'}
                    size={27}
                    color={isSaved ? OVERLAY_ACTIVE : OVERLAY_WHITE}
                    style={TEXT_SHADOW_STYLE}
                  />
                  <Text className="text-[11px] font-semibold text-white" style={TEXT_SHADOW_STYLE}>
                    {isSaved ? 'Đã lưu' : 'Lưu'}
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Hàng footer: Thời gian + Loa + Mở rộng chỉ hiện mượt khi dừng video; Dấu 3 chấm luôn thẳng cột action bên phải */}
            <View className="mb-2 flex-row items-center justify-between">
              <Animated.View
                testID="post-video-viewer-paused-bar"
                pointerEvents={showCenterControls ? 'box-none' : 'none'}
                accessibilityElementsHidden={!showCenterControls}
                style={{ opacity: centerControlsOpacity }}
                className="flex-1 flex-row items-center justify-between"
              >
                <Text className="text-xs font-semibold text-white" style={TEXT_SHADOW_STYLE}>
                  {formatSeconds(currentTime)} / {formatSeconds(duration)}
                </Text>

                <View className="flex-row items-center">
                  <Pressable
                    testID="post-video-viewer-mute"
                    accessibilityRole="button"
                    accessibilityLabel={isMuted ? 'Bật tiếng' : 'Tắt tiếng'}
                    onPress={toggleMute}
                    hitSlop={8}
                    className="mr-4 p-1"
                  >
                    <Ionicons
                      name={isMuted ? 'volume-mute-outline' : 'volume-high-outline'}
                      size={22}
                      color={OVERLAY_WHITE}
                      style={TEXT_SHADOW_STYLE}
                    />
                  </Pressable>

                  <Pressable
                    testID="post-video-viewer-expand"
                    accessibilityRole="button"
                    accessibilityLabel="Ẩn nút điều khiển và phóng to"
                    onPress={() => setIsExpanded(true)}
                    hitSlop={8}
                    className="mr-2 p-1"
                  >
                    <Ionicons
                      name="expand-outline"
                      size={21}
                      color={OVERLAY_WHITE}
                      style={TEXT_SHADOW_STYLE}
                    />
                  </Pressable>
                </View>
              </Animated.View>

              {/* Dấu 3 chấm nằm cùng cột w-11 với các action bên phải */}
              <Pressable
                testID="post-video-viewer-more"
                accessibilityRole="button"
                accessibilityLabel="Mở tùy chọn video"
                onPress={() => setShowMenu(true)}
                hitSlop={8}
                className="w-11 items-center justify-center py-1"
              >
                <Ionicons
                  name="ellipsis-horizontal"
                  size={22}
                  color={OVERLAY_WHITE}
                  style={TEXT_SHADOW_STYLE}
                />
              </Pressable>
            </View>

            {/* Thanh tiến độ luôn hiển thị ở dưới cùng nhất (không ẩn khi đang phát) */}
            <View
              testID="post-video-viewer-progress"
              pointerEvents="none"
              className="h-[3px] w-full overflow-hidden rounded-full bg-white/30"
            >
              <View className="h-full bg-white" style={{ width: `${progressPercent}%` }} />
            </View>
          </View>
        </SafeAreaView>
      </Animated.View>

      {/* Nút Thu nhỏ (chỉ hiện mượt mà khi đã ẩn các action khác) */}
      <Animated.View
        pointerEvents={isExpanded ? 'box-none' : 'none'}
        accessibilityElementsHidden={!isExpanded}
        style={{ opacity: collapseOpacity }}
        className="absolute bottom-0 right-0 z-30"
      >
        <SafeAreaView edges={['bottom', 'right']}>
          <View className="px-4 pb-3">
            <Pressable
              testID="post-video-viewer-collapse"
              accessibilityRole="button"
              accessibilityLabel="Thu nhỏ và hiện lại nút điều khiển"
              onPress={() => setIsExpanded(false)}
              hitSlop={10}
              className="h-10 w-10 items-center justify-center rounded-full bg-black/45"
            >
              <Ionicons name="contract-outline" size={22} color={OVERLAY_WHITE} />
            </Pressable>
          </View>
        </SafeAreaView>
      </Animated.View>

      {/* Bottom Sheet dấu 3 chấm cho Video (Ảnh 4) */}
      <Modal
        visible={showMenu}
        transparent
        animationType="slide"
        onRequestClose={() => setShowMenu(false)}
      >
        <Pressable
          onPress={() => setShowMenu(false)}
          className="flex-1 justify-end bg-black/50"
        >
          <Pressable className="gap-3 rounded-t-3xl bg-neutral-900 px-4 pb-8 pt-3">
            <View className="mx-auto mb-1 h-1 w-10 rounded-full bg-neutral-600" />
            {menuGroups.map((group, groupIdx) => (
              <View
                key={`vg-${groupIdx}`}
                className="overflow-hidden rounded-2xl bg-neutral-800"
              >
                {group.map((opt, idx) => (
                  <Pressable
                    key={opt.id}
                    accessibilityRole="button"
                    accessibilityLabel={opt.label}
                    onPress={opt.onPress}
                    className={`flex-row items-center justify-between px-4 py-3.5 ${
                      idx > 0 ? 'border-t border-neutral-700/60' : ''
                    }`}
                  >
                    <View className="flex-row items-center gap-3.5">
                      <Ionicons name={opt.icon} size={22} color={OVERLAY_WHITE} />
                      <Text className="text-[15px] font-medium text-white">{opt.label}</Text>
                    </View>
                    {opt.hasArrow ? (
                      <Ionicons name="chevron-forward" size={18} color={OVERLAY_MUTED} />
                    ) : null}
                  </Pressable>
                ))}
              </View>
            ))}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
});
