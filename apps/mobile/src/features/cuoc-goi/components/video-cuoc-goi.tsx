import { useEffect, useState } from 'react';
import { View } from 'react-native';
import type { Room, RoomEventCallbacks } from 'livekit-client';
import type { TrackReference } from '@livekit/components-react';

type TrackHinh = { doiPhuong?: TrackReference; toi?: TrackReference };

const SU_KIEN_DOI_TRACK = [
  'trackSubscribed',
  'trackUnsubscribed',
  'trackMuted',
  'trackUnmuted',
  'localTrackPublished',
  'localTrackUnpublished',
  'participantConnected',
  'participantDisconnected',
] as const satisfies readonly (keyof RoomEventCallbacks)[];

/** Track camera của mình và của đối phương, cập nhật khi phòng đổi. */
function useTrackHinh(room: Room): TrackHinh {
  const [trackHinh, datTrackHinh] = useState<TrackHinh>({});
  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Track } = require('livekit-client') as typeof import('livekit-client');
    const doc = () => {
      const tham = (
        p: { getTrackPublication(s: never): unknown } | undefined,
        participant: unknown,
      ) => {
        const publication = p?.getTrackPublication(Track.Source.Camera as never) as
          { track?: unknown; isMuted: boolean } | undefined;
        return publication?.track && !publication.isMuted
          ? ({ participant, publication, source: Track.Source.Camera } as unknown as TrackReference)
          : undefined;
      };
      const doiPhuong = [...room.remoteParticipants.values()][0];
      datTrackHinh({
        toi: tham(room.localParticipant, room.localParticipant),
        doiPhuong: tham(doiPhuong, doiPhuong),
      });
    };
    doc();
    SU_KIEN_DOI_TRACK.forEach((ten) => room.on(ten, doc));
    return () => {
      SU_KIEN_DOI_TRACK.forEach((ten) => room.off(ten, doc));
    };
  }, [room]);
  return trackHinh;
}

/**
 * Hình cuộc gọi video: hình đối phương phủ kín, hình của mình là khung nhỏ ở góc. Nạp `VideoTrack` muộn vì nó kéo theo
 * module WebRTC native (không có trong Jest và bản web).
 */
export function VideoCuocGoi({ room }: { room: Room }) {
  const { doiPhuong, toi } = useTrackHinh(room);
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { VideoTrack } = require('@livekit/react-native') as typeof import('@livekit/react-native');
  return (
    <View className="absolute inset-0 bg-background">
      {doiPhuong ? <VideoTrack trackRef={doiPhuong} objectFit="cover" style={{ flex: 1 }} /> : null}
      {toi ? (
        <View className="absolute right-4 top-16 h-40 w-28 overflow-hidden rounded-2xl border border-border bg-card">
          <VideoTrack trackRef={toi} objectFit="cover" mirror zOrder={1} style={{ flex: 1 }} />
        </View>
      ) : null}
    </View>
  );
}
