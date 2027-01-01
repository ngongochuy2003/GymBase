import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Image as ExpoImage } from 'expo-image';
import { useVideoPlayer } from 'expo-video';
import { PostVideoPlayer, useAnhBiaVideo } from '@/shared/ui-kit/post-video-player';
import { RemoteImage } from '@/shared/ui-kit/remote-image';
import { useThemeColors } from '@/shared/theme/theme';
import { useTepTin } from '../hooks/use-tep-tin';
import type { TinNhan } from '../types';
import { TepChoXem } from './tep-cho-xem';
import { useTiLeVideo } from './tep-dinh-kem';
import { KhungXemTep, XemAnh } from './xem-tep';

const DAY_KHUNG = { width: '100%', height: '100%' } as const;

/** Ô vuông xem trước một tệp; bấm để phóng to (ảnh) hoặc phát (video). */
export function OThuVien({ tep, className }: { tep: TinNhan; className?: string }) {
  const [mo, setMo] = useState(false);
  const fileId = tep.tep_tin_id ?? undefined;
  const { url, urlNho, ghiChu, thuLai } = useTepTin(fileId);
  const anhBia = urlNho !== url ? urlNho : undefined;
  if (!url)
    return (
      <TepChoXem ghiChu={ghiChu} thuLai={thuLai} className={`aspect-square rounded-lg p-1 ${className ?? ''}`} />
    );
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
          <ThuNhoVideo anh={anhBia} url={url} />
        )}
      </Pressable>
      {tep.loai_tep === 'anh' ? (
        <XemAnh visible={mo} onDong={() => setMo(false)} uri={url} fileId={fileId} />
      ) : (
        <KhungXemTep visible={mo} onDong={() => setMo(false)} nhanDong="Đóng video">
          <VideoPhongTo uri={url} anhBia={anhBia} />
        </KhungXemTep>
      )}
    </>
  );
}

function VideoPhongTo({ uri, anhBia }: { uri: string; anhBia?: string }) {
  // Server chưa có ảnh bìa thì đo khung hình trên máy, không thì video dọc bị cắt vuông.
  const [tiLeMay, setTiLeMay] = useState<number>();
  const doKhung = useCallback((rong: number, cao: number) => setTiLeMay(rong / cao), []);
  const tiLe = useTiLeVideo(anhBia) ?? tiLeMay ?? 1;
  return (
    <View className="max-h-full w-full" style={{ aspectRatio: tiLe }}>
      <PostVideoPlayer
        uri={uri}
        poster={anhBia}
        aspectRatio={null}
        style={DAY_KHUNG}
        loop={false}
        onKichThuoc={doKhung}
        accessibilityLabel="Video"
      />
    </View>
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
