import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useVideoPlayer, VideoView, type VideoPlayer, type VideoThumbnail } from 'expo-video';
import { cssInterop } from 'nativewind';
import { Icon } from '@/shared/icons';
import { resolveMediaUrl } from '@/core/config/api-origin';

// Thành phần của bên thứ ba không tự nhận `className`.
cssInterop(ExpoImage, { className: 'style' });

export interface PostVideoPlayerProps {
  uri: string;
  style?: StyleProp<ViewStyle>;
  /** null: không ép tỷ lệ, kích thước theo `style`. */
  aspectRatio?: number | null;
  autoPlay?: boolean;
  loop?: boolean;
  onPress?(): void;
  /** Giữ lâu trên khung video (ví dụ thu hồi tin nhắn). */
  onLongPress?(): void;
  accessibilityLabel?: string;
  /** Ảnh bìa do server tạo; có thì dùng, không thì tự lấy khung hình đầu trên máy. */
  poster?: string;
  /** false: ẩn nút phát và nút tiếng, khi nơi dùng tự vẽ nút riêng đè lên. */
  controls?: boolean;
  /** Kích thước khung hình đo được trên máy; chỉ gọi khi không có `poster`. */
  onKichThuoc?(rong: number, cao: number): void;
}

/**
 * Ảnh khung hình đầu của video, để hiện lúc chưa phát (VideoView ở Android để đen đến khi phát). Trả undefined khi chưa
 * có hoặc nền tảng không hỗ trợ.
 */
export function useAnhBiaVideo(player: VideoPlayer | null | undefined): VideoThumbnail | undefined {
  const [anh, setAnh] = useState<VideoThumbnail>();
  useEffect(() => {
    if (!player?.generateThumbnailsAsync) return;
    let huy = false;
    const lay = () => {
      player
        .generateThumbnailsAsync(0.1)
        .then(([t]) => {
          if (!huy && t) setAnh(t);
        })
        .catch(() => {
          // Chưa tải xong nguồn hoặc không tạo được: giữ nền mặc định.
        });
    };
    const sub = player.addListener?.('statusChange', ({ status }: { status: string }) => {
      if (status === 'readyToPlay') lay();
    });
    if (player.status === 'readyToPlay') lay();
    return () => {
      huy = true;
      sub?.remove?.();
    };
  }, [player]);
  return anh;
}

export function PostVideoPlayer({
  uri,
  style,
  aspectRatio = 4 / 5,
  autoPlay = false,
  loop = true,
  onPress,
  onLongPress,
  accessibilityLabel = 'Video bài viết',
  poster,
  controls = true,
  onKichThuoc,
}: PostVideoPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [isMuted, setIsMuted] = useState(true);
  const [showControls, setShowControls] = useState(true);
  const [daPhat, setDaPhat] = useState(autoPlay);
  /** Hết video mà không lặp: máy phát đứng ở cuối, `play` không chạy lại nếu chưa tua về đầu. */
  const daHet = useRef(false);
  const hideControlsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resolvedUri = useMemo(() => resolveMediaUrl(uri) ?? uri, [uri]);

  const player = useVideoPlayer(resolvedUri, (p) => {
    p.loop = loop;
    p.muted = isMuted;
    if (autoPlay) {
      try {
        p.play();
      } catch {
        // Tránh throw nếu autoplay chưa sẵn sàng
      }
    }
  });

  useEffect(() => {
    if (!player) return;

    const playListener = player.addListener?.('playingChange', ({ isPlaying: playing }: { isPlaying: boolean }) => {
      setIsPlaying(playing);
      if (playing) setDaPhat(true);
    });

    const hetListener = player.addListener?.('playToEnd', () => {
      daHet.current = true;
    });

    const muteListener = player.addListener?.('mutedChange', ({ muted }: { muted: boolean }) => {
      setIsMuted(muted);
    });

    return () => {
      playListener?.remove?.();
      hetListener?.remove?.();
      muteListener?.remove?.();
    };
  }, [player]);

  useEffect(
    () => () => {
      if (hideControlsTimer.current) clearTimeout(hideControlsTimer.current);
    },
    [],
  );

  // Màn khác che lên thì Android hủy bề mặt vẽ, quay lại chỉ còn khung đen: dừng phát và hiện lại ảnh bìa.
  useFocusEffect(
    useCallback(
      () => () => {
        try {
          player?.pause();
        } catch {
          // Máy phát đã được giải phóng cùng màn.
        }
        setIsPlaying(false);
        setDaPhat(false);
        setShowControls(true);
      },
      [player],
    ),
  );

  const resetHideTimer = useCallback(() => {
    setShowControls(true);
    if (hideControlsTimer.current) {
      clearTimeout(hideControlsTimer.current);
    }
    hideControlsTimer.current = setTimeout(() => {
      setShowControls(false);
    }, 2500);
  }, []);

  const togglePlay = useCallback(() => {
    if (!player) return;
    try {
      if (isPlaying) {
        player.pause();
        setIsPlaying(false);
        setShowControls(true);
      } else {
        if (daHet.current) {
          daHet.current = false;
          player.replay();
        }
        player.play();
        setIsPlaying(true);
        resetHideTimer();
      }
    } catch {
      // Fallback
    }
  }, [isPlaying, player, resetHideTimer]);

  const toggleMute = useCallback(() => {
    if (!player) return;
    try {
      // eslint-disable-next-line react-hooks/immutability
      player.muted = !isMuted;
      setIsMuted(!isMuted);
      resetHideTimer();
    } catch {
      // Fallback
    }
  }, [isMuted, player, resetHideTimer]);

  // Có ảnh bìa từ server thì khỏi tạo khung hình trên máy.
  const anhBiaMay = useAnhBiaVideo(poster ? null : player);
  const { width: rong, height: cao } = anhBiaMay ?? {};
  useEffect(() => {
    if (rong && cao) onKichThuoc?.(rong, cao);
  }, [rong, cao, onKichThuoc]);
  const anhBia = poster ? { uri: resolveMediaUrl(poster) ?? poster } : anhBiaMay;

  return (
    <View
      testID="post-video-player-container"
      accessibilityRole="none"
      accessibilityLabel={accessibilityLabel}
      className="relative w-full overflow-hidden rounded-[16px] border-hairline border-border bg-card dark:border-0 dark:bg-background"
      style={[aspectRatio ? { aspectRatio } : undefined, style]}
    >
      <VideoView
        player={player}
        // VideoView trên web báo lỗi nếu nhận `className` qua cssInterop, nên đặt bằng `style`.
        style={{ width: '100%', height: '100%' }}
        contentFit="cover"
        nativeControls={false}
      />

      {anhBia && !daPhat ? (
        <ExpoImage
          testID="post-video-thumbnail"
          source={anhBia}
          contentFit="cover"
          pointerEvents="none"
          className="absolute inset-0"
        />
      ) : null}

      {/* Vùng bấm tương tác */}
      <Pressable
        testID="post-video-tap-area"
        onLongPress={onLongPress}
        onPress={() => {
          if (onPress) {
            onPress();
          } else {
            togglePlay();
          }
        }}
        className="absolute inset-0 items-center justify-center"
      >
        {/* Nút Play/Pause ở chính giữa */}
        {controls && (!isPlaying || showControls) && (
          <Pressable
            testID="post-video-toggle-play"
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? 'Tạm dừng video' : 'Phát video'}
            onPress={togglePlay}
            hitSlop={8}
            className="h-[48px] w-[48px] items-center justify-center rounded-full bg-black/60"
          >
            <Icon
              name={isPlaying ? 'pause' : 'play'}
              size={24}
              color="white"
            />
          </Pressable>
        )}

        {/* Nút bật/tắt tiếng ở góc dưới */}
        {controls && showControls && (
          <Pressable
            testID="post-video-toggle-mute"
            accessibilityRole="button"
            accessibilityLabel={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            onPress={toggleMute}
            hitSlop={8}
            className="absolute bottom-[8px] right-[8px] h-[32px] w-[32px] items-center justify-center rounded-full bg-black/60"
          >
            <Icon
              name={isMuted ? 'volume-mute' : 'volume-high'}
              size={16}
              color="white"
            />
          </Pressable>
        )}
      </Pressable>
    </View>
  );
}
