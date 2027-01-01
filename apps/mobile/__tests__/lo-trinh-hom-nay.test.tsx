import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import { useThoiDiemHomNay } from '@/features/lo-trinh/hooks/use-thoi-diem-hom-nay';

let mockVaoLaiMan: (() => void) | undefined;
jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => {
    mockVaoLaiMan = chay;
    jest.requireActual('react').useEffect(chay, [chay]);
  },
}));

let doiTrangThai: ((trangThai: AppStateStatus) => void) | undefined;
beforeEach(() => {
  // 23:30 ngày 18/12 giờ Việt Nam.
  jest.useFakeTimers({ now: new Date('2026-12-18T16:30:00Z') });
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_loai, nghe) => {
    doiTrangThai = nghe as typeof doiTrangThai;
    return { remove: jest.fn() } as never;
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('app để ngầm qua nửa đêm giờ Việt Nam rồi mở lại thì sang ngày mới', async () => {
  const { result } = await renderHook(() => useThoiDiemHomNay());
  const luc = result.current;

  jest.setSystemTime(new Date('2026-12-18T16:59:00Z'));
  await act(async () => doiTrangThai?.('active'));
  // Cùng ngày thì giữ nguyên, không vẽ lại các thẻ.
  expect(result.current).toBe(luc);

  jest.setSystemTime(new Date('2026-12-18T17:10:00Z'));
  await act(async () => doiTrangThai?.('active'));
  expect(result.current.toISOString()).toBe('2026-12-18T17:10:00.000Z');
});

test('quay lại màn sau nửa đêm thì cũng sang ngày mới', async () => {
  const { result } = await renderHook(() => useThoiDiemHomNay());

  jest.setSystemTime(new Date('2026-12-18T17:10:00Z'));
  await act(async () => mockVaoLaiMan?.());

  expect(result.current.toISOString()).toBe('2026-12-18T17:10:00.000Z');
});
