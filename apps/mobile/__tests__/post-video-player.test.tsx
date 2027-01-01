import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { PostVideoPlayer } from '@/shared/ui-kit';

const mockNghe = new Map<string, (suKien?: unknown) => void>();
const mockPlayer = {
  play: jest.fn(),
  pause: jest.fn(),
  replay: jest.fn(),
  addListener: (ten: string, nghe: () => void) => {
    mockNghe.set(ten, nghe);
    return { remove: () => mockNghe.delete(ten) };
  },
};
let mockRoiMan: (() => void) | undefined;
jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => () => void) =>
    jest.requireActual('react').useEffect(() => {
      mockRoiMan = chay();
      return mockRoiMan;
    }, [chay]),
}));
jest.mock('expo-video', () => ({ useVideoPlayer: () => mockPlayer, VideoView: () => null }));

test('video xem hết thì bấm phát sẽ chạy lại từ đầu; đang dừng giữa chừng thì phát tiếp', async () => {
  await render(<PostVideoPlayer uri="https://cdn.gymbase.vn/a.mp4" loop={false} />);
  const phat = () => fireEvent.press(screen.getByTestId('post-video-toggle-play'));

  await phat();
  expect(mockPlayer.replay).not.toHaveBeenCalled();

  await act(async () => {
    mockNghe.get('playToEnd')?.();
    mockNghe.get('playingChange')?.({ isPlaying: false });
  });
  await phat();
  expect(mockPlayer.replay).toHaveBeenCalledTimes(1);
  expect(mockPlayer.play).toHaveBeenCalledTimes(2);
});

test('mở màn khác khi đang phát: dừng video, quay lại thấy ảnh bìa và nút phát thay vì khung đen', async () => {
  await render(<PostVideoPlayer uri="https://cdn.gymbase.vn/a.mp4" poster="https://cdn.gymbase.vn/a.jpg" />);
  await act(async () => mockNghe.get('playingChange')?.({ isPlaying: true }));
  expect(screen.queryByTestId('post-video-thumbnail')).toBeNull();

  mockPlayer.pause.mockClear();
  await act(async () => mockRoiMan?.());

  expect(mockPlayer.pause).toHaveBeenCalled();
  expect(screen.getByTestId('post-video-thumbnail')).toBeTruthy();
  expect(screen.getByLabelText('Phát video')).toBeTruthy();
});
