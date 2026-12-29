import React, { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Modal, Platform, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/font-text';
import { isVideoUrl } from '@/shared/file';
import { useTheme } from '@/shared/theme/theme';
import { PostVideoPlayer, RemoteImage } from '@/shared/ui-kit';
import type { MediaItem } from '../types';

export interface MediaGridProps {
  items: MediaItem[];
  max?: number;
  onAdd(): void;
  onRemove(id: string): void;
  onEdit?(item: MediaItem): void;
  /** Ghi đè cách vẽ một thumbnail. */
  renderItem?(item: MediaItem, remove: () => void): React.ReactNode;
}

function dinhDangThoiLuong(durationMs?: number): string {
  if (!durationMs || durationMs <= 0) return 'VIDEO';
  // Một số nền tảng trả giây nếu < 1000, hoặc mili giây; chuẩn hóa về giây.
  const tongGiay = durationMs > 1000 ? Math.round(durationMs / 1000) : Math.round(durationMs);
  const phut = Math.floor(tongGiay / 60);
  const giay = tongGiay % 60;
  return `${phut}:${giay.toString().padStart(2, '0')}`;
}

export function MediaGrid({ items, onRemove, onEdit, renderItem }: MediaGridProps) {
  const [previewVideoUri, setPreviewVideoUri] = useState<string | null>(null);
  const { colors } = useTheme();

  if (items.length === 0) return null;

  return (
    <View className="flex-row flex-wrap gap-2.5">
      {items.map((item, index) => {
        const remove = () => onRemove(item.id);
        if (renderItem) return <View key={item.id}>{renderItem(item, remove)}</View>;

        const isVideo = item.type === 'video' || isVideoUrl(item.uri);

        return (
          <View
            key={item.id}
            className="relative aspect-square w-[48.5%] overflow-hidden rounded-2xl bg-secondary"
          >
            {/* Nội dung Media Thumbnail */}
            {isVideo && Platform.OS === 'web' ? (
              // @ts-ignore: React Native Web video element
              <video
                src={item.uri}
                preload="metadata"
                muted
                playsInline
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : isVideo ? (
              <PostVideoPlayer
                uri={item.uri}
                aspectRatio={undefined}
                autoPlay={false}
                loop={false}
                style={{ width: '100%', height: '100%' }}
              />
            ) : (
              <RemoteImage
                uri={item.uri}
                accessibilityLabel="Ảnh đã chọn"
                style={{ width: '100%', height: '100%' }}
              />
            )}

            {/* Badge góc trên trái: 1/3 cho ảnh hoặc 0:15 cho video */}
            <View className="absolute left-2 top-2 flex-row items-center gap-1 rounded-full bg-black/60 px-2.5 py-1">
              <Ionicons
                name={isVideo ? 'videocam-outline' : 'image-outline'}
                size={13}
                color={colors.onPrimary}
              />
              <Text className="text-[11px] font-semibold text-primary-foreground">
                {isVideo ? dinhDangThoiLuong(item.durationMs) : `${index + 1}/${items.length}`}
              </Text>
            </View>

            {/* Nút Play giữa khung cho Video */}
            {isVideo ? (
              <Pressable
                testID={`preview-video-${item.id}`}
                accessibilityRole="button"
                accessibilityLabel="Xem trước video đã chọn"
                onPress={() => setPreviewVideoUri(item.uri)}
                className="absolute inset-0 items-center justify-center"
              >
                <View className="h-11 w-11 items-center justify-center rounded-full bg-black/55">
                  <Ionicons name="play" size={20} color={colors.onPrimary} />
                </View>
              </Pressable>
            ) : null}

            {/* Nút Xóa tròn trắng góc trên phải */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isVideo ? 'Xóa video' : 'Xóa ảnh'}
              onPress={remove}
              hitSlop={8}
              className="absolute right-2 top-2 z-10 h-7 w-7 items-center justify-center rounded-full bg-card"
            >
              <Ionicons name="close" size={16} color={colors.text} />
            </Pressable>

            {/* Nút Chỉnh sửa góc dưới trái */}
            {onEdit ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Chỉnh sửa media"
                onPress={() => onEdit(item)}
                className="absolute bottom-2 left-2 z-10 flex-row items-center gap-1 rounded-full bg-black/60 px-2.5 py-1"
              >
                <Ionicons name="pencil-outline" size={12} color={colors.onPrimary} />
                <Text className="text-[11px] font-medium text-primary-foreground">Chỉnh sửa</Text>
              </Pressable>
            ) : null}
          </View>
        );
      })}

      {/* Modal Xem trước Video đã chọn */}
      {previewVideoUri ? (
        <Modal
          visible={Boolean(previewVideoUri)}
          transparent
          animationType="fade"
          onRequestClose={() => setPreviewVideoUri(null)}
          statusBarTranslucent
        >
          <View className="flex-1 justify-center bg-black/90">
            <SafeAreaView className="flex-1 justify-between">
              <View className="flex-row items-center justify-between px-4 py-3">
                <Text className="text-base font-bold text-primary-foreground">Xem trước video</Text>
                <Pressable
                  testID="close-video-preview"
                  accessibilityRole="button"
                  accessibilityLabel="Đóng xem trước"
                  onPress={() => setPreviewVideoUri(null)}
                  hitSlop={12}
                  className="h-9 w-9 items-center justify-center rounded-full bg-black/60"
                >
                  <Ionicons name="close" size={22} color={colors.onPrimary} />
                </Pressable>
              </View>

              <View className="flex-1 items-center justify-center px-4 pb-6">
                <PostVideoPlayer
                  uri={previewVideoUri}
                  aspectRatio={undefined}
                  autoPlay={true}
                  loop={true}
                  style={{ width: '100%', height: '80%', maxHeight: 520, borderRadius: 16 }}
                />
              </View>
            </SafeAreaView>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}
