import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFileUrl } from '@/shared/components/user-avatar';
import { PostVideoPlayer } from '@/shared/ui-kit/post-video-player';
import { RemoteImage } from '@/shared/ui-kit/remote-image';
import { useThemeColors } from '@/shared/theme/theme';
import type { TinNhan } from '../types';

const DAY_KHUNG = { width: '100%', height: '100%' } as const;

/** Ô vuông xem trước một tệp; bấm để phóng to (ảnh) hoặc phát (video). */
export function OThuVien({ tep, className }: { tep: TinNhan; className?: string }) {
  const { colors } = useThemeColors();
  const [mo, setMo] = useState(false);
  const url = useFileUrl(tep.tep_tin_id ?? undefined);
  const fileId = tep.tep_tin_id ?? undefined;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tep.loai_tep === 'video' ? 'Xem video' : 'Xem ảnh'}
        onPress={() => setMo(true)}
        className={`aspect-square overflow-hidden rounded-lg bg-secondary ${className ?? ''}`}
      >
        {tep.loai_tep === 'anh' ? (
          <RemoteImage uri={url} media={fileId ? { fileId } : undefined} style={DAY_KHUNG} />
        ) : (
          <View className="flex-1 items-center justify-center">
            <Ionicons name="videocam" size={26} color={colors.muted} />
          </View>
        )}
      </Pressable>
      <Modal visible={mo} transparent animationType="fade" onRequestClose={() => setMo(false)}>
        <Pressable
          accessibilityLabel="Đóng"
          onPress={() => setMo(false)}
          className="flex-1 justify-center bg-black"
        >
          {tep.loai_tep === 'anh' ? (
            <View className="flex-1">
              <RemoteImage
                uri={url}
                media={fileId ? { fileId } : undefined}
                resizeMode="contain"
                style={DAY_KHUNG}
              />
            </View>
          ) : url ? (
            <PostVideoPlayer uri={url} aspectRatio={1} loop={false} accessibilityLabel="Video" />
          ) : null}
        </Pressable>
      </Modal>
    </>
  );
}
