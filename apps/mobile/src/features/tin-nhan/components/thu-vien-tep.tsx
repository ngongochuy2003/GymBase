import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFileUrl } from '@/shared/components/user-avatar';
import { Image as ExpoImage } from 'expo-image';
import { useVideoPlayer } from 'expo-video';
import { PostVideoPlayer, useAnhBiaVideo } from '@/shared/ui-kit/post-video-player';
import { RemoteImage } from '@/shared/ui-kit/remote-image';
import { useThemeColors } from '@/shared/theme/theme';
import type { TinNhan } from '../types';

const DAY_KHUNG = { width: '100%', height: '100%' } as const;

/** Ô vuông xem trước một tệp; bấm để phóng to (ảnh) hoặc phát (video). */
export function OThuVien({ tep, className }: { tep: TinNhan; className?: string }) {
  const [mo, setMo] = useState(false);
  const fileId = tep.tep_tin_id ?? undefined;
  const url = useFileUrl(fileId);
  const urlNho = useFileUrl(fileId, 'nho');
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tep.loai_tep === 'video' ? 'Xem video' : 'Xem ảnh'}
        onPress={() => setMo(true)}
        className={`aspect-square overflow-hidden rounded-lg bg-secondary ${className ?? ''}`}
      >
        {tep.loai_tep === 'anh' ? (
          <RemoteImage uri={urlNho} media={fileId ? { fileId: `${fileId}.nho` } : undefined} style={DAY_KHUNG} />
        ) : (
          <ThuNhoVideo anh={urlNho !== url ? urlNho : undefined} url={url} />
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
            <PostVideoPlayer uri={url} poster={urlNho !== url ? urlNho : undefined} aspectRatio={1} loop={false} accessibilityLabel="Video" />
          ) : null}
        </Pressable>
      </Modal>
    </>
  );
}

/** Ô video trong lưới: ảnh bìa do server tạo; chưa có thì lấy khung hình đầu trên máy. Kèm nút play. */
function ThuNhoVideo({ anh, url }: { anh?: string; url?: string }) {
  const { colors } = useThemeColors();
  return (
    <View className="flex-1 items-center justify-center">
      {anh ? (
        <ExpoImage source={{ uri: anh }} contentFit="cover" style={DAY_KHUNG} />
      ) : (
        <KhungHinhTrenMay url={url} />
      )}
      <View className="absolute h-9 w-9 items-center justify-center rounded-full bg-primary">
        <Ionicons name="play" size={18} color={colors.onPrimary} />
      </View>
    </View>
  );
}

/** Dự phòng khi server chưa có ảnh bìa: tạo player chỉ để lấy khung hình đầu. */
function KhungHinhTrenMay({ url }: { url?: string }) {
  const player = useVideoPlayer(url ?? null);
  const anh = useAnhBiaVideo(player);
  return anh ? <ExpoImage source={anh} contentFit="cover" style={DAY_KHUNG} /> : null;
}
