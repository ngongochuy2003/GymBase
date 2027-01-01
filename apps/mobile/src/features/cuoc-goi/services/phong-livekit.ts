import type { Room as LiveKitRoom } from 'livekit-client';
import type { PhongGoi } from '../logic/bo-dieu-khien';

/** `PhongGoi` thật: giữ `room` để màn gọi lấy track hình. */
export type PhongLiveKit = PhongGoi & { room: LiveKitRoom };

let daDangKyGlobals = false;

/**
 * Cài WebRTC và các polyfill của LiveKit cho React Native (một lần). `autoConfigureAudioSession: false` vì `expo-callkit-telecom`
 * giữ phiên âm thanh theo cuộc gọi hệ thống (CallKit, Core-Telecom); để LiveKit tự cấu hình sẽ giành quyền với nó trên iOS.
 * Nạp muộn (require trong hàm) để Jest và bản web không phải nạp module native.
 */
function dangKyGlobals(): void {
  if (daDangKyGlobals) return;
  const livekitRn: typeof import('@livekit/react-native') =
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@livekit/react-native');
  const { registerGlobals } = livekitRn;
  registerGlobals({ autoConfigureAudioSession: false });
  daDangKyGlobals = true;
}

/**
 * Phòng LiveKit cho một cuộc gọi. Cấu hình theo issue #76: thoại dùng Opus (codec âm thanh duy nhất của LiveKit, tiếng nói, DTX và RED
 * bật), video bật simulcast, adaptive stream và dynacast, mặc định 540p (layer 180p, 360p đi kèm).
 * TODO(CALL): kiểm trên máy thật: Wi-Fi sang 4G giữa cuộc chỉ khựng vài giây, và định tuyến âm thanh (tai nghe, loa ngoài) với Core-Telecom.
 */
export function taoPhongLiveKit(): PhongLiveKit {
  dangKyGlobals();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const lk = require('livekit-client') as typeof import('livekit-client');
  const room = new lk.Room({
    adaptiveStream: true,
    dynacast: true,
    audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    videoCaptureDefaults: { resolution: lk.VideoPresets.h540.resolution, facingMode: 'user' },
    publishDefaults: {
      simulcast: true,
      videoEncoding: lk.VideoPresets.h540.encoding,
      audioPreset: lk.AudioPresets.speech,
      dtx: true,
      red: true,
    },
  });
  let khiNgat: (() => void) | undefined;
  let chuDongNgat = false;
  room.on(lk.RoomEvent.Disconnected, () => {
    if (!chuDongNgat) khiNgat?.();
  });

  return {
    room,
    async noi({ url, token }, { mic, camera }) {
      await room.connect(url, token);
      if (mic) await room.localParticipant.setMicrophoneEnabled(true);
      if (camera) await room.localParticipant.setCameraEnabled(true);
    },
    async ngat() {
      chuDongNgat = true;
      await room.disconnect();
    },
    async datMic(bat) {
      await room.localParticipant.setMicrophoneEnabled(bat);
    },
    async datCamera(bat) {
      await room.localParticipant.setCameraEnabled(bat);
    },
    khiNgatBatThuong(xuLy) {
      khiNgat = xuLy;
    },
  };
}
