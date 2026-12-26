import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useFileUrl } from '@/shared/components/user-avatar';
import { PostVideoPlayer } from '@/shared/ui-kit/post-video-player';
import { RemoteImage } from '@/shared/ui-kit/remote-image';
import type { LoaiTep } from '../types';
import { TinThoai } from './tin-thoai';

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
  const urlNho = useFileUrl(fileId, 'nho');
  const nguon = uri ?? urlKy;
  const [phongTo, setPhongTo] = useState(false);
  if (loai === 'video') {
    if (!nguon) return <View className="h-56 w-56 rounded-2xl bg-secondary" />;
    return (
      <View className="w-56">
        <PostVideoPlayer
          uri={nguon}
          poster={urlNho !== urlKy ? urlNho : undefined}
          aspectRatio={1}
          loop={false}
          onLongPress={onGiu}
          accessibilityLabel="Video trong tin nhắn"
        />
      </View>
    );
  }
  if (loai === 'ghi_am') return <TinThoai uri={nguon} onGiu={onGiu} />;
  return (
    <>
      <Pressable
        onPress={() => setPhongTo(true)}
        onLongPress={onGiu}
        className="h-56 w-56 overflow-hidden rounded-2xl"
      >
        <RemoteImage
          uri={uri ?? urlNho}
          media={fileId ? { fileId: `${fileId}.nho` } : undefined}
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
