import { act, renderHook } from '@testing-library/react-native';
import { useHeaderActions } from '@/shared/navigation';

const mockPush = jest.fn();
jest.mock('@/shared/notifications/hooks', () => ({
  useThongBaoHeader: () => ({ coChuaDoc: false, moThongBao: jest.fn() }),
}));
jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  useRouter: () => ({ push: mockPush, navigate: jest.fn() }),
}));

it('nút tìm kiếm trên đầu mọi tab mở màn tìm kiếm', async () => {
  const { result } = await renderHook(() => useHeaderActions());
  await act(async () => result.current.onActionPress('search'));
  expect(mockPush).toHaveBeenCalledWith('/tim-kiem');
});
