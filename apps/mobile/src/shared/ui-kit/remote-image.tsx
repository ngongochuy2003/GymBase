import { useState } from 'react';
import { Image as ExpoImage } from 'expo-image';
import { cssInterop } from 'nativewind';
import {
  Image,
  View,
  type ImageLoadEvent,
  type ImageResizeMode,
  type ImageStyle,
  type StyleProp,
} from 'react-native';
import { resolveMediaUrl } from '@/core/config/api-origin';
import { cn } from '@/lib/utils';
import { layThongTinAnh, type ImageMeta } from '../file/image-cache';

export interface RemoteImageProps {
  uri?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ImageStyle>;
  className?: string;
  /** Mặc định bo góc ảnh theo token; avatar truyền `circle`. */
  circle?: boolean;
  resizeMode?: ImageResizeMode;
  onLoad?(event: ImageLoadEvent): void;
  /** Thông tin đi kèm ảnh (file_id, blurhash). Bỏ trống thì tra theo URL trong `ghiNhoThongTinAnh`. */
  media?: ImageMeta;
}

cssInterop(ExpoImage, { className: 'style' });

/** `resizeMode` của React Native tương ứng `contentFit` của expo-image. */
const CONTENT_FIT = {
  cover: 'cover',
  contain: 'contain',
  stretch: 'fill',
  center: 'none',
  none: 'none',
  repeat: 'cover',
} as const;

/**
 * Ảnh từ URL; lỗi tải hoặc không có URI thì hiện nền xám thay vì crash/trống.
 * Ảnh có `file_id` hoặc blurhash (tệp do người dùng tải lên) đi qua expo-image: cache theo `file_id` và hiện bản mờ khi đang tải.
 * Ảnh còn lại dùng `Image` của React Native như cũ.
 */
export function RemoteImage({
  uri,
  accessibilityLabel,
  style,
  className,
  circle,
  resizeMode = 'cover',
  onLoad,
  media,
}: RemoteImageProps) {
  const [failedUri, setFailedUri] = useState<string | undefined>(undefined);
  const resolvedUri = resolveMediaUrl(uri);
  // `rounded-full` đứng sau `className` để ảnh tròn không bị lớp bo góc khác đè.
  const lop = cn(
    'overflow-hidden rounded-[16px] bg-background dark:bg-card',
    className,
    circle && 'rounded-full',
  );
  const failed = Boolean(resolvedUri && failedUri === resolvedUri);

  const handleError = (error?: unknown) => {
    if (__DEV__) {
      console.warn('[RemoteImage] Không tải được ảnh:', resolvedUri, error);
    }
    setFailedUri(resolvedUri);
  };

  if (!resolvedUri || failed) {
    return (
      <View
        testID="image-fallback"
        accessibilityLabel={accessibilityLabel}
        className={lop}
        style={style as object}
      />
    );
  }

  const meta = media ?? layThongTinAnh(resolvedUri);
  if (meta?.fileId || meta?.blurhash) {
    return (
      <ExpoImage
        accessibilityLabel={accessibilityLabel}
        source={{ uri: resolvedUri, cacheKey: meta.fileId }}
        placeholder={meta.blurhash ? { blurhash: meta.blurhash } : undefined}
        placeholderContentFit={CONTENT_FIT[resizeMode]}
        contentFit={CONTENT_FIT[resizeMode]}
        cachePolicy="memory-disk"
        transition={0}
        onError={(event) => handleError(event.error)}
        // Người gọi đang nhận sự kiện kiểu React Native (`nativeEvent.source`), nên đổi lại cho khớp.
        onLoad={(event) =>
          onLoad?.({
            nativeEvent: {
              source: { width: event.source.width, height: event.source.height, uri: resolvedUri },
            },
          } as ImageLoadEvent)
        }
        className={lop}
        style={style as object}
      />
    );
  }

  return (
    <Image
      accessibilityLabel={accessibilityLabel}
      source={{ uri: resolvedUri }}
      resizeMode={resizeMode}
      fadeDuration={0}
      onError={(event) => handleError(event.nativeEvent?.error)}
      onLoad={onLoad}
      className={lop}
      style={style as object}
    />
  );
}
