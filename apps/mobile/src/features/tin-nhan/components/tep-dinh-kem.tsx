import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { useFileUrl } from '@/shared/components/user-avatar';
import { PostVideoPlayer } from '@/shared/ui-kit/post-video-player';
import { RemoteImage } from '@/shared/ui-kit/remote-image';
import type { LoaiTep } from '../types';

const DAY_KHUNG = { width: '100%', height: '100%' } as const;

/**
 * Tệp đính kèm trong bong bóng chat. Tin đã gửi truyền `fileId` (lấy URL ký từ server), tin đang gửi truyền `uri` trên máy.
 */
export function TepDinhKem({
  loai,
  fileId,
  uri,
  onGiu,
}: {
  loai: LoaiTep;
  fileId?: string;
  uri?: string;
  /** Giữ lâu (thu hồi tin của tôi). */
  onGiu?: () => void;
}) {
  const urlKy = useFileUrl(fileId);
  const nguon = uri ?? urlKy;
  const [phongTo, setPhongTo] = useState(false);
  if (loai === 'video') {
    if (!nguon) return <View className="h-56 w-56 rounded-2xl bg-secondary" />;
    return (
      <View className="w-56">
        <PostVideoPlayer
          uri={nguon}
          aspectRatio={1}
          loop={false}
          onLongPress={onGiu}
          accessibilityLabel="Video trong tin nhắn"
        />
      </View>
    );
  }
  if (loai === 'ghi_am') {
    // TODO(DINHKEM): chưa phát được ghi âm (cần thư viện âm thanh); hiện bong bóng để còn thả cảm xúc hoặc thu hồi.
    return (
      <Pressable
        onLongPress={onGiu}
        className="flex-row items-center gap-2 rounded-2xl border border-border bg-card px-3.5 py-2.5"
      >
        <Text className="text-sm text-card-foreground">Tin nhắn thoại</Text>
      </Pressable>
    );
  }
  return (
    <>
      <Pressable
        onPress={() => setPhongTo(true)}
        onLongPress={onGiu}
        className="h-56 w-56 overflow-hidden rounded-2xl"
      >
        <RemoteImage
          uri={nguon}
          media={fileId ? { fileId } : undefined}
          accessibilityLabel="Ảnh trong tin nhắn"
          style={DAY_KHUNG}
        />
      </Pressable>
      <Modal visible={phongTo} transparent animationType="fade" onRequestClose={() => setPhongTo(false)}>
        <Pressable
          accessibilityLabel="Đóng ảnh"
          onPress={() => setPhongTo(false)}
          className="flex-1 bg-black"
        >
          <View className="flex-1">
            <RemoteImage
              uri={nguon}
              media={fileId ? { fileId } : undefined}
              resizeMode="contain"
              style={DAY_KHUNG}
            />
          </View>
        </Pressable>
      </Modal>
    </>
  );
}
