/** expo-audio là thư viện native, không chạy được trong Jest; test nào cần điều khiển thì đặt lại giá trị trả về. */
export const RecordingPresets = { HIGH_QUALITY: {} };
export const requestRecordingPermissionsAsync = jest.fn(async () => ({ granted: true }));
export const setAudioModeAsync = jest.fn(async () => {});
export const useAudioRecorder = jest.fn(() => ({
  prepareToRecordAsync: jest.fn(async () => {}),
  record: jest.fn(),
  stop: jest.fn(async () => {}),
  uri: null as string | null,
}));
export const useAudioRecorderState = jest.fn(() => ({ isRecording: false, durationMillis: 0 }));
export const useAudioPlayer = jest.fn(() => ({ play: jest.fn(), pause: jest.fn(), seekTo: jest.fn() }));
export const useAudioPlayerStatus = jest.fn(() => ({
  playing: false,
  currentTime: 0,
  duration: 0,
  didJustFinish: false,
}));
