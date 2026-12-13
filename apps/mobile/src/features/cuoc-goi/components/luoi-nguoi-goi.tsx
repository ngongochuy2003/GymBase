import { useEffect, useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { Pressable, View } from 'react-native';
import type { Room } from 'livekit-client';
import type { TrackReference } from '@livekit/components-react';
import { Text } from '@/components/ui/font-text';
import { ScrollView } from '@/components/ui/scroll';
import { palette } from '@/shared/theme/palette';
import { chiaLuoi, tenNguoiTrongPhong, type NguoiPhong } from '../logic/hien-thi';

type NguoiCoHinh = NguoiPhong & { hinh?: TrackReference };

const SU_KIEN_DOI_PHONG = [
  'participantConnected',
  'participantDisconnected',
  'activeSpeakersChanged',
  'trackSubscribed',
  'trackUnsubscribed',
  'trackMuted',
  'trackUnmuted',
  'localTrackPublished',
  'localTrackUnpublished',
] as const;

/** Người trong phòng (kể cả mình), cập nhật khi có người vào, ra, nói, bật tắt mic hoặc camera. */
function useNguoiTrongPhong(
  room: Room,
  thanhVien: readonly { tai_khoan_id: string; ten_hien_thi: string }[] | undefined,
): NguoiCoHinh[] {
  const [nguoi, datNguoi] = useState<NguoiCoHinh[]>([]);
  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Track } = require('livekit-client') as typeof import('livekit-client');
    const doc = () => {
      const tatCa = [room.localParticipant, ...room.remoteParticipants.values()];
      datNguoi(
        tatCa.map((p) => {
          const laToi = p === room.localParticipant;
          const kenh = p.getTrackPublication(Track.Source.Camera);
          const coHinh = Boolean(kenh?.track) && !kenh?.isMuted;
          return {
            id: p.identity,
            ten: tenNguoiTrongPhong(p.identity, laToi, thanhVien),
            laToi,
            mic: p.isMicrophoneEnabled,
            coHinh,
            dangNoi: p.isSpeaking,
            hinh: coHinh
              ? ({
                  participant: p,
                  publication: kenh,
                  source: Track.Source.Camera,
                } as unknown as TrackReference)
              : undefined,
          };
        }),
      );
    };
    doc();
    SU_KIEN_DOI_PHONG.forEach((ten) => room.on(ten, doc));
    return () => {
      SU_KIEN_DOI_PHONG.forEach((ten) => room.off(ten, doc));
    };
  }, [room, thanhVien]);
  return nguoi;
}

function OGoi({
  nguoi,
  lon,
  onPress,
}: {
  nguoi: NguoiCoHinh;
  lon?: boolean;
  onPress?: () => void;
}) {
  const mau = palette[useColorScheme().colorScheme === 'dark' ? 'dark' : 'light'];
  // Nạp muộn: `VideoTrack` kéo theo module WebRTC native (không có trong Jest và bản web).
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { VideoTrack } = require('@livekit/react-native') as typeof import('@livekit/react-native');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${nguoi.ten}${nguoi.mic ? '' : ', đã tắt micro'}`}
      onPress={onPress}
      className={`overflow-hidden rounded-2xl border bg-card ${
        nguoi.dangNoi ? 'border-primary' : 'border-border'
      } ${lon ? 'flex-1' : 'h-28 w-24'}`}
    >
      {nguoi.hinh ? (
        <VideoTrack
          trackRef={nguoi.hinh}
          objectFit="cover"
          mirror={nguoi.laToi}
          style={{ flex: 1 }}
        />
      ) : (
        <View className="flex-1 items-center justify-center">
          <View
            className={`items-center justify-center rounded-full bg-secondary ${lon ? 'h-24 w-24' : 'h-12 w-12'}`}
          >
            <Text className={`font-bold text-secondary-foreground ${lon ? 'text-3xl' : 'text-lg'}`}>
              {nguoi.ten.trim().charAt(0).toUpperCase() || '?'}
            </Text>
          </View>
        </View>
      )}
      <View className="absolute bottom-0 left-0 right-0 flex-row items-center gap-1 bg-background/70 px-2 py-1">
        {nguoi.mic ? null : <Ionicons name="mic-off" size={12} color={mau.error} />}
        <Text className="flex-1 text-xs text-foreground" numberOfLines={1}>
          {nguoi.ten}
        </Text>
      </View>
    </Pressable>
  );
}

/**
 * Lưới gọi nhóm: một ô lớn (người đang nói, hoặc người được chạm chọn) kèm hàng ô nhỏ cho những người còn lại. Mỗi ô hiện
 * hình camera hoặc chữ cái đầu, tên và biểu tượng tắt mic; viền nổi bật cho người đang nói. Dùng cho cả gọi thoại lẫn video:
 * thoại thì các ô là danh sách người trong phòng.
 */
// TODO(CALL): thử trên máy thật nhiều máy cùng phòng (tối đa 8 video): lưới, người đang nói, tải CPU và băng thông khi nhiều ô cùng bật hình; chưa chạy ngoài Jest.
export function LuoiNguoiGoi({
  room,
  thanhVien,
}: {
  room: Room;
  thanhVien: readonly { tai_khoan_id: string; ten_hien_thi: string }[] | undefined;
}) {
  const nguoi = useNguoiTrongPhong(room, thanhVien);
  const [ghimId, datGhimId] = useState<string>();
  const { chinh, phu } = useMemo(() => chiaLuoi(nguoi, ghimId), [nguoi, ghimId]);
  if (!chinh) return null;
  return (
    <View className="flex-1 gap-2 px-4">
      <Text className="text-center text-xs text-muted-foreground" accessibilityLiveRegion="polite">
        {nguoi.length} người trong phòng
      </Text>
      <OGoi nguoi={chinh} lon onPress={() => datGhimId(undefined)} />
      {phu.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="max-h-28 grow-0">
          <View className="flex-row gap-2">
            {phu.map((n) => (
              <OGoi key={n.id} nguoi={n} onPress={() => datGhimId(n.id)} />
            ))}
          </View>
        </ScrollView>
      ) : null}
    </View>
  );
}
