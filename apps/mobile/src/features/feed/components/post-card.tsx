import { memo, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Image, Pressable, useWindowDimensions, View, type ImageLoadEvent } from 'react-native';
import { ScrollView } from '@/components/ui/scroll';
import { Text } from '@/components/ui/font-text';
import { Icon } from '@/shared/icons';
import { isVideoUrl } from '@/shared/file';
import { useThemeColors } from '@/shared/theme/theme';
import { resolveMediaUrl } from '@/core/config/api-origin';
import { cn } from '@/lib/utils';
import { RemoteImage, Surface } from '@/shared/ui-kit';
import { AvatarTacGia } from './avatar-tac-gia';
import { NhanThoiGian } from './nhan-thoi-gian';
import { PostVideoPlayer } from './post-video-player';

export const MIN_POST_ASPECT_RATIO = 4 / 5; // Tối đa độ dọc (0.8) để ảnh không choán hết màn hình
export const MAX_POST_ASPECT_RATIO = 16 / 9; // Tối đa độ ngang (1.777) để ảnh không quá dẹt
export const DEFAULT_POST_ASPECT_RATIO = 4 / 3; // Tỷ lệ mặc định khi chưa load

// Viền mảnh quanh ảnh chỉ có ở giao diện sáng.
const VIEN_ANH_SANG = 'border-hairline border-border dark:border-0';
const KHUNG_CUON = `aspect-[4/5] overflow-hidden rounded-[16px] bg-card ${VIEN_ANH_SANG}`;
const LUOI_ANH = `aspect-square w-full gap-[2px] overflow-hidden rounded-[16px] ${VIEN_ANH_SANG}`;
const ANH_DAY_KHUNG = 'h-full w-full rounded-none';
const NUT_NHO = 'p-[2px]';

/** URL tệp đổi chữ ký sau mỗi lần tải lại bài; bỏ phần đó để ảnh, video không bị dựng lại làm trang nhảy. */
const khoaTep = (uri: string, index: number) => `${uri.split('?')[0]}-${index}`;

export interface PostImageProps {
  uri: string;
}

/** Khung hiển thị ảnh bài viết tự thích ứng tỷ lệ, thu nhỏ vừa vặn không phóng to cắt xén. */
export function PostImage({ uri }: PostImageProps) {
  const [aspectRatio, setAspectRatio] = useState<number | undefined>(undefined);

  const applyDimensions = useCallback((width: number, height: number) => {
    if (width > 0 && height > 0) {
      const rawRatio = width / height;
      const clampedRatio = Math.min(
        MAX_POST_ASPECT_RATIO,
        Math.max(MIN_POST_ASPECT_RATIO, rawRatio),
      );
      setAspectRatio(clampedRatio);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const resolvedUri = resolveMediaUrl(uri);
    if (!resolvedUri) return;

    try {
      if (typeof Image.getSize === 'function') {
        Image.getSize(
          resolvedUri,
          (width, height) => {
            if (active) {
              applyDimensions(width, height);
            }
          },
          () => {
            // Giữ tỷ lệ mặc định nếu không đo được kích thước trước
          },
        );
      }
    } catch {
      // Bỏ qua lỗi trong môi trường Jest / không có NativeModules
    }

    return () => {
      active = false;
    };
  }, [applyDimensions, uri]);

  const handleLoad = useCallback(
    (e: ImageLoadEvent) => {
      const source = e.nativeEvent?.source;
      const width = source?.width;
      const height = source?.height;

      if (width && height) {
        applyDimensions(width, height);
      }
    },
    [applyDimensions],
  );

  return (
    <View
      testID="post-image-container"
      className="w-full items-center justify-center overflow-hidden rounded-[16px] border-hairline border-border bg-card dark:border-0"
      style={{ aspectRatio: aspectRatio ?? DEFAULT_POST_ASPECT_RATIO }}
    >
      <RemoteImage
        uri={uri}
        accessibilityLabel="Ảnh bài viết"
        className="h-full w-full"
        resizeMode="contain"
        onLoad={handleLoad}
      />
    </View>
  );
}

/** Nhãn đè góc trên trái ảnh, video còn chờ kiểm duyệt. */
function NhanKiemDuyet() {
  return (
    <View
      pointerEvents="none"
      className="absolute left-[8px] top-[8px] rounded-full bg-black/60 px-[10px] py-[4px]"
    >
      <Text className="text-[11px] font-semibold text-white">Đang kiểm duyệt</Text>
    </View>
  );
}

export interface PostMediaCarouselProps {
  images: string[];
  /** Các URL trong `images` còn chờ kiểm duyệt. */
  pendingUris?: string[];
  onImagePress?(index: number): void;
}

/**
 * Hiển thị ảnh bài viết dạng Carousel cuộn ngang theo thiết kế mới:
 * - 1 ảnh: Chiếm trọn khung bài viết với tỷ lệ dọc 4:5 và bo góc tròn mềm mại.
 * - Từ 2 ảnh trở lên: Cho phép người dùng vuốt ngang lướt xem các ảnh tiếp theo,
 *   ảnh kế tiếp nhô sang một phần để trực quan nhận biết được.
 */
export function PostMediaCarousel({ images, pendingUris, onImagePress }: PostMediaCarouselProps) {
  const { width: windowWidth } = useWindowDimensions();
  const nhanCho = (uri: string) => (pendingUris?.includes(uri) ? <NhanKiemDuyet /> : null);
  if (!images || images.length === 0) return null;

  // 1 media: Chiếm 100% chiều ngang cột nội dung
  if (images.length === 1) {
    const singleUri = images[0]!;
    if (isVideoUrl(singleUri)) {
      return (
        <View testID="post-video-container-0" className="w-full">
          <PostVideoPlayer
            uri={singleUri}
            onPress={() => onImagePress?.(0)}
            accessibilityLabel="Video bài viết"
          />
          {nhanCho(singleUri)}
        </View>
      );
    }
    return (
      <Pressable
        testID="post-image-pressable-0"
        accessibilityRole="button"
        accessibilityLabel="Xem ảnh bài viết"
        onPress={() => onImagePress?.(0)}
        disabled={!onImagePress}
        className="w-full"
      >
        <PostImage uri={singleUri} />
        {nhanCho(singleUri)}
      </Pressable>
    );
  }

  // Từ 2 media trở lên: Vuốt ngang (horizontal ScrollView)
  // Mỗi media rộng khoảng 76% chiều rộng cột để media sau lấp ló bên phải
  const safeWidth = windowWidth > 0 ? windowWidth : 375;
  const itemWidth = Math.max(210, Math.min(290, Math.round((safeWidth - 72) * 0.76)));

  return (
    <ScrollView
      testID="post-media-carousel"
      horizontal
      showsHorizontalScrollIndicator={false}
      nestedScrollEnabled
      contentContainerClassName="gap-[10px] pr-[16px]"
    >
      {images.map((uri, index) => {
        const isVideo = isVideoUrl(uri);
        if (isVideo) {
          return (
            <View
              key={khoaTep(uri, index)}
              testID={`post-video-container-${index}`}
              className={KHUNG_CUON}
              style={{ width: itemWidth }}
            >
              <PostVideoPlayer
                uri={uri}
                onPress={() => onImagePress?.(index)}
                accessibilityLabel={`Video bài viết ${index + 1}`}
              />
              {nhanCho(uri)}
            </View>
          );
        }
        return (
          <Pressable
            key={khoaTep(uri, index)}
            testID={`post-image-pressable-${index}`}
            accessibilityRole="button"
            accessibilityLabel={`Xem ảnh bài viết ${index + 1}`}
            onPress={() => onImagePress?.(index)}
            disabled={!onImagePress}
            className={KHUNG_CUON}
            style={{ width: itemWidth }}
          >
            <RemoteImage
              uri={uri}
              accessibilityLabel={`Ảnh bài viết ${index + 1}`}
              className="h-full w-full"
              resizeMode="cover"
            />
            {nhanCho(uri)}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export interface PostMediaGridProps {
  images: string[];
  onImagePress?(index: number): void;
}

/** Hiển thị lưới ảnh/video bài viết (chế độ grid). */
export function PostMediaGrid({ images, onImagePress }: PostMediaGridProps) {
  if (!images || images.length === 0) return null;

  // 1 ảnh: dùng PostImage tự điều chỉnh tỷ lệ
  if (images.length === 1) {
    return (
      <Pressable
        testID="post-image-pressable-0"
        onPress={() => onImagePress?.(0)}
        disabled={!onImagePress}
        className="w-full"
      >
        <PostImage uri={images[0]!} />
      </Pressable>
    );
  }

  // 2 ảnh: chia dọc khung làm 2, mỗi ảnh chiếm 50% chiều ngang
  if (images.length === 2) {
    return (
      <View testID="post-media-grid-2" className={`flex-row ${LUOI_ANH}`}>
        <Pressable
          testID="post-image-pressable-0"
          onPress={() => onImagePress?.(0)}
          disabled={!onImagePress}
          className="h-full flex-1 overflow-hidden"
        >
          <RemoteImage uri={images[0]} className={ANH_DAY_KHUNG} resizeMode="cover" />
        </Pressable>
        <Pressable
          testID="post-image-pressable-1"
          onPress={() => onImagePress?.(1)}
          disabled={!onImagePress}
          className="h-full flex-1 overflow-hidden"
        >
          <RemoteImage uri={images[1]} className={ANH_DAY_KHUNG} resizeMode="cover" />
        </Pressable>
      </View>
    );
  }

  // 3 ảnh: ảnh đầu to hơn 2 ảnh sau
  if (images.length === 3) {
    return (
      <View testID="post-media-grid-3" className={`flex-row ${LUOI_ANH}`}>
        <Pressable
          testID="post-image-pressable-0"
          onPress={() => onImagePress?.(0)}
          disabled={!onImagePress}
          className="h-full flex-1 overflow-hidden"
        >
          <RemoteImage uri={images[0]} className={ANH_DAY_KHUNG} resizeMode="cover" />
        </Pressable>
        <View className="h-full flex-1 gap-[2px] overflow-hidden">
          <Pressable
            testID="post-image-pressable-1"
            onPress={() => onImagePress?.(1)}
            disabled={!onImagePress}
            className="w-full flex-1 overflow-hidden"
          >
            <RemoteImage uri={images[1]} className={ANH_DAY_KHUNG} resizeMode="cover" />
          </Pressable>
          <Pressable
            testID="post-image-pressable-2"
            onPress={() => onImagePress?.(2)}
            disabled={!onImagePress}
            className="w-full flex-1 overflow-hidden"
          >
            <RemoteImage uri={images[2]} className={ANH_DAY_KHUNG} resizeMode="cover" />
          </Pressable>
        </View>
      </View>
    );
  }

  // Từ 4 ảnh trở lên: chia khung làm 4 phần (lưới 2x2)
  const remainingCount = images.length - 4;
  return (
    <View testID="post-media-grid-4" className={LUOI_ANH}>
      <View className="flex-1 flex-row gap-[2px] overflow-hidden">
        <Pressable
          testID="post-image-pressable-0"
          onPress={() => onImagePress?.(0)}
          disabled={!onImagePress}
          className="relative h-full flex-1 overflow-hidden"
        >
          <RemoteImage uri={images[0]} className={ANH_DAY_KHUNG} resizeMode="cover" />
        </Pressable>
        <Pressable
          testID="post-image-pressable-1"
          onPress={() => onImagePress?.(1)}
          disabled={!onImagePress}
          className="relative h-full flex-1 overflow-hidden"
        >
          <RemoteImage uri={images[1]} className={ANH_DAY_KHUNG} resizeMode="cover" />
        </Pressable>
      </View>
      <View className="flex-1 flex-row gap-[2px] overflow-hidden">
        <Pressable
          testID="post-image-pressable-2"
          onPress={() => onImagePress?.(2)}
          disabled={!onImagePress}
          className="relative h-full flex-1 overflow-hidden"
        >
          <RemoteImage uri={images[2]} className={ANH_DAY_KHUNG} resizeMode="cover" />
        </Pressable>
        <Pressable
          testID="post-image-pressable-3"
          onPress={() => onImagePress?.(3)}
          disabled={!onImagePress}
          className="relative h-full flex-1 overflow-hidden"
        >
          <RemoteImage uri={images[3]} className={ANH_DAY_KHUNG} resizeMode="cover" />
          {remainingCount > 0 ? (
            <View
              testID="post-media-remaining-overlay"
              className="absolute inset-0 items-center justify-center bg-black/55"
            >
              <Text className="text-center text-[28px] font-bold text-white">{`+${remainingCount}`}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>
    </View>
  );
}

export interface PostCardAction {
  id: string;
  icon: string;
  activeIcon?: string;
  count?: number;
  active?: boolean;
  align?: 'start' | 'end';
  label?: string;
  onPress(): void;
}

export interface PostCardProps {
  author: { id?: string; name: string; avatarUri?: string };
  timeLabel: string;
  /** Lúc đăng (ISO); có thì nhãn thời gian tự cập nhật, không thì hiện `timeLabel`. */
  publishedAt?: string;
  content: string;
  imageUri?: string;
  imageUris?: string[];
  /** Ảnh, video còn chờ kiểm duyệt: hiện nhãn đè lên. */
  pendingUris?: string[];
  actions: PostCardAction[];
  onMorePress?(): void;
  onDeletePress?(): void;
  /** Ghi đè cách vẽ từng action. */
  renderAction?(action: PostCardAction): ReactNode;
  /** Có thu gọn nội dung dài hơn 100 ký tự hay không (mặc định: true). */
  truncateContent?: boolean;
  /** Giới hạn ký tự thu gọn (mặc định: 100). */
  maxContentLength?: number;
  /** Bấm vào nội dung bài viết hoặc chữ đọc thêm */
  onPressContent?(): void;
  /** Bấm vào ảnh bài viết */
  onPressImage?(index: number): void;
  /** Bấm vào tên hoặc avatar tác giả để xem hồ sơ */
  onPressAuthor?(): void;
  /** Bố cục ảnh: 'carousel' (vuốt ngang theo mockup), 'grid' (lưới chia ô), 'stack' (xếp dọc). Mặc định 'carousel'. */
  imageLayout?: 'carousel' | 'grid' | 'stack';
  /** Có hiển thị badge dấu cộng trên avatar không (mặc định: không). */
  showAvatarBadge?: boolean;
  onAvatarBadgePress?(): void;
}

function formatCount(value: number): string {
  return value.toLocaleString('vi-VN');
}

function DefaultAction({ action }: { action: PostCardAction }) {
  const { colors } = useThemeColors();
  const isLike = action.id === 'like';
  const isSave = action.id === 'save';
  const name = action.active && action.activeIcon ? action.activeIcon : action.icon;
  const color = action.active
    ? isLike
      ? colors.like
      : isSave
        ? colors.primary
        : colors.text
    : colors.text;
  return (
    <Pressable
      testID={`post-action-${action.id}`}
      accessibilityRole="button"
      accessibilityLabel={action.label ?? action.id}
      accessibilityState={{ selected: action.active }}
      onPress={action.onPress}
      hitSlop={8}
      className="flex-row items-center gap-[6px]"
    >
      <Icon name={name} size={20} color={color} />
      {action.count !== undefined ? (
        <Text
          className={cn('text-[13px]', action.active && isLike ? 'text-like' : 'text-foreground')}
        >
          {formatCount(action.count)}
        </Text>
      ) : null}
    </Pressable>
  );
}

export const PostCard = memo(function PostCard({
  author,
  timeLabel,
  publishedAt,
  content,
  imageUri,
  imageUris,
  pendingUris,
  actions,
  onMorePress,
  onDeletePress,
  renderAction,
  truncateContent = true,
  maxContentLength = 100,
  onPressContent,
  onPressImage,
  onPressAuthor,
  imageLayout = 'carousel',
  showAvatarBadge = false,
  onAvatarBadgePress,
}: PostCardProps) {
  const { colors } = useThemeColors();
  const images = useMemo(() => {
    if (imageUris && imageUris.length > 0) {
      return imageUris.filter(Boolean);
    }
    if (imageUri) {
      return [imageUri];
    }
    return [];
  }, [imageUri, imageUris]);

  const draw = (action: PostCardAction) => (
    <View key={action.id}>
      {renderAction ? renderAction(action) : <DefaultAction action={action} />}
    </View>
  );

  const shouldTruncate = Boolean(truncateContent && content && content.length > maxContentLength);
  const displayContent = shouldTruncate ? content.slice(0, maxContentLength).trimEnd() : content;

  const handleMediaPress = useCallback(
    (index: number) => {
      if (onPressImage) {
        onPressImage(index);
      } else if (onPressContent) {
        onPressContent();
      }
    },
    [onPressContent, onPressImage],
  );

  return (
    <Surface className="gap-0 rounded-none border-0 border-b px-[16px] pb-[12px] pt-[14px] shadow-none">
      <View className="w-full flex-row items-start">
        {/* Cột trái: Avatar tròn + Badge dấu cộng + */}
        <View className="w-[40px] items-center pt-[2px]">
          <View className="relative h-[40px] w-[40px]">
            <Pressable
              testID="post-author-avatar-pressable"
              accessibilityRole="button"
              accessibilityLabel={`Hồ sơ ${author.name}`}
              onPress={onPressAuthor}
              disabled={!onPressAuthor}
            >
              <AvatarTacGia
                uri={author.avatarUri}
                ten={author.name}
                className="h-[40px] w-[40px]"
              />
            </Pressable>
            {showAvatarBadge ? (
              <Pressable
                testID="avatar-plus-badge"
                accessibilityRole="button"
                accessibilityLabel="Theo dõi tác giả"
                onPress={onAvatarBadgePress}
                hitSlop={4}
                className="absolute bottom-[-1px] right-[-1px] h-[16px] w-[16px] items-center justify-center rounded-full border-[1.5px] border-card bg-foreground"
              >
                <Icon name="plus" size={9} color={colors.surface} />
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* Cột phải: Toàn bộ nội dung bài viết theo thiết kế */}
        <View className="ml-[12px] flex-1">
          {/* 1. Header: Tên tác giả + Thời gian đăng (bên phải tên) + Nút tùy chọn (...) */}
          <View className="min-h-[24px] flex-row items-center justify-between">
            <View className="flex-1 flex-row items-center gap-[8px]">
              <Pressable
                testID="post-author-name-pressable"
                accessibilityRole="button"
                accessibilityLabel={`Hồ sơ ${author.name}`}
                onPress={onPressAuthor}
                disabled={!onPressAuthor}
                hitSlop={4}
                className="shrink"
              >
                <Text numberOfLines={2} className="text-[15px] font-bold text-foreground">
                  {author.name}
                </Text>
              </Pressable>
              <NhanThoiGian
                iso={publishedAt}
                duPhong={timeLabel}
                className="shrink-0 text-[12px] text-muted-foreground"
              />
            </View>
            <View className="ml-[8px] shrink-0 flex-row items-center gap-[12px]">
              <Pressable
                testID="post-more-button"
                accessibilityRole="button"
                accessibilityLabel="Tùy chọn"
                onPress={onMorePress}
                hitSlop={8}
                className={NUT_NHO}
              >
                <Icon name="more" size={20} color={colors.muted} />
              </Pressable>
              {onDeletePress ? (
                <Pressable
                  testID="post-delete-button"
                  accessibilityRole="button"
                  accessibilityLabel="Xóa bài viết"
                  onPress={onDeletePress}
                  hitSlop={8}
                  className={NUT_NHO}
                >
                  <Icon name="close" size={20} color={colors.muted} />
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* 2. Nội dung Text: Nhấn vào văn bản chuyển sang xem chi tiết */}
          {content ? (
            <Pressable
              testID="post-content-pressable"
              accessibilityRole="button"
              accessibilityLabel="Nội dung bài viết"
              onPress={onPressContent}
              disabled={!onPressContent}
              className="mb-[6px] mt-[4px] w-full"
            >
              <Text className="text-[15px] leading-[21px] text-foreground">
                {displayContent}
                {shouldTruncate ? (
                  <Text
                    testID="post-read-more"
                    className="text-[14px] font-normal text-muted-foreground opacity-70"
                  >
                    ...đọc thêm
                  </Text>
                ) : null}
              </Text>
            </Pressable>
          ) : null}

          {/* 3. Ảnh bài viết: Carousel vuốt ngang / Grid / Stack */}
          {images.length > 0 ? (
            <View className="mb-[8px] mt-[4px] w-full">
              {imageLayout === 'stack' ? (
                <View testID="post-media-stack" className="w-full gap-[4px]">
                  {images.map((uri, index) => {
                    const isVideo = isVideoUrl(uri);
                    if (isVideo) {
                      return (
                        <View
                          key={khoaTep(uri, index)}
                          testID={`post-stack-video-${index}`}
                          className="w-full"
                        >
                          <PostVideoPlayer
                            uri={uri}
                            onPress={() => handleMediaPress(index)}
                            accessibilityLabel={`Video ${index + 1}`}
                          />
                          {pendingUris?.includes(uri) ? <NhanKiemDuyet /> : null}
                        </View>
                      );
                    }
                    return (
                      <Pressable
                        key={khoaTep(uri, index)}
                        testID={`post-stack-image-${index}`}
                        accessibilityRole="button"
                        accessibilityLabel={`Xem ảnh ${index + 1}`}
                        onPress={() => handleMediaPress(index)}
                        className="w-full"
                      >
                        <PostImage uri={uri} />
                        {pendingUris?.includes(uri) ? <NhanKiemDuyet /> : null}
                      </Pressable>
                    );
                  })}
                </View>
              ) : imageLayout === 'grid' ? (
                <PostMediaGrid images={images} onImagePress={handleMediaPress} />
              ) : (
                <PostMediaCarousel
                  images={images}
                  pendingUris={pendingUris}
                  onImagePress={handleMediaPress}
                />
              )}
            </View>
          ) : null}

          {/* 4. Hàng nút Action: Like, Comment, Share, Repost, Save */}
          <View className="flex-row items-center justify-between pb-[2px] pt-[4px]">
            <View className="flex-row items-center gap-[20px]">
              {actions.filter((a) => a.align !== 'end').map(draw)}
            </View>
            <View className="flex-row items-center gap-[20px]">
              {actions.filter((a) => a.align === 'end').map(draw)}
            </View>
          </View>
        </View>
      </View>
    </Surface>
  );
});
