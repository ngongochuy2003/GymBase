import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { ThanhGhiAm } from '@/features/tin-nhan/components/thanh-ghi-am';

const mockMay = {
  uri: 'file:///ghi.m4a',
  prepareToRecordAsync: jest.fn(async () => undefined),
  record: jest.fn(),
  stop: jest.fn(async (): Promise<void> => undefined),
};
jest.mock('expo-audio', () => ({
  RecordingPresets: { HIGH_QUALITY: {} },
  requestRecordingPermissionsAsync: async () => ({ granted: true }),
  setAudioModeAsync: async () => undefined,
  useAudioRecorder: () => mockMay,
  useAudioRecorderState: () => ({ isRecording: true, durationMillis: 1000 }),
}));

describe('ThanhGhiAm', () => {
  beforeEach(() => jest.clearAllMocks());

  it('bấm gửi hai lần liền chỉ gửi một tin', async () => {
    let dungXong = () => {};
    mockMay.stop.mockReturnValue(new Promise((xong) => (dungXong = xong)));
    const onGui = jest.fn();
    const onDong = jest.fn();
    await render(<ThanhGhiAm onGui={onGui} onDong={onDong} />);
    const nut = screen.getByLabelText('Gửi ghi âm');

    await fireEvent.press(nut);
    await fireEvent.press(nut);
    await act(async () => dungXong());

    await waitFor(() => expect(onDong).toHaveBeenCalledTimes(1));
    expect(onGui).toHaveBeenCalledTimes(1);
  });

  it('dừng ghi bị lỗi: báo và đóng thanh ghi, không treo', async () => {
    const baoLoi = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockMay.stop.mockRejectedValueOnce(new Error('hỏng'));
    const onGui = jest.fn();
    const onDong = jest.fn();
    await render(<ThanhGhiAm onGui={onGui} onDong={onDong} />);

    await fireEvent.press(screen.getByLabelText('Gửi ghi âm'));

    await waitFor(() => expect(onDong).toHaveBeenCalledTimes(1));
    expect(onGui).not.toHaveBeenCalled();
    expect(baoLoi).toHaveBeenCalled();
  });
});
