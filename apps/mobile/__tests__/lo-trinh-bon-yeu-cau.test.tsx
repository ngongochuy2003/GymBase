import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { DanhSachBaiTap } from '@/features/lo-trinh/components/check-in-buoi-tap';
import {
  datLaiBanNhap,
  layBanNhap,
  themBua,
} from '@/features/lo-trinh/data/ban-nhap-lo-trinh-store';
import { DatBuaAnScreen } from '@/features/lo-trinh/screens/dat-bua-an-screen';
import { laLinkHopLe } from '@/features/lo-trinh/utils/link-huong-dan';
import { AppProviders } from '@/providers/app-providers';

// Animation chạy trên luồng UI của native; trong test dùng bản giả.
// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  // Màn luôn được coi là đang mở.
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  useRouter: () => ({ push: jest.fn(), back: mockBack }),
}));
jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(),
  requestCameraPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
}));

const ve = (con: React.ReactElement) => render(<AppProviders>{con}</AppProviders>);

beforeEach(async () => {
  jest.clearAllMocks();
  await act(() => {
    datLaiBanNhap();
  });
});

describe('thêm, xóa bữa ăn (N40)', () => {
  test('thêm được tới 6 bữa rồi thôi', () => {
    expect(themBua()).toBeTruthy();
    expect(themBua()).toBeTruthy();
    expect(themBua()).toBeTruthy();
    expect(themBua()).toBeNull();
    expect(layBanNhap().buaAn).toHaveLength(6);
  });

  test('đổi tên và xóa bữa ở màn chi tiết', async () => {
    const id = themBua() ?? '';
    await ve(<DatBuaAnScreen buaId={id} />);
    await fireEvent.changeText(screen.getByLabelText('Tên bữa'), 'Bữa xế');
    expect(layBanNhap().buaAn.find((b) => b.id === id)?.ten).toBe('Bữa xế');
    await fireEvent.press(screen.getByLabelText('Xóa bữa'));
    // Chưa xác nhận thì bữa còn nguyên; "Hủy" đóng hộp hỏi.
    await fireEvent.press(screen.getByLabelText('Hủy'));
    expect(screen.queryByLabelText('Xác nhận xóa')).toBeNull();
    expect(layBanNhap().buaAn.some((b) => b.id === id)).toBe(true);
    await fireEvent.press(screen.getByLabelText('Xóa bữa'));
    await fireEvent.press(screen.getByLabelText('Xác nhận xóa'));
    expect(layBanNhap().buaAn.some((b) => b.id === id)).toBe(false);
    expect(mockBack).toHaveBeenCalled();
  });
});

describe('link hướng dẫn (N41)', () => {
  test('chỉ nhận https có tên miền', () => {
    expect(laLinkHopLe('https://youtu.be/abc')).toBe(true);
    expect(laLinkHopLe('http://youtu.be/abc')).toBe(false);
    expect(laLinkHopLe('https://abc')).toBe(false);
    expect(laLinkHopLe('javascript:alert(1)')).toBe(false);
    expect(laLinkHopLe(undefined)).toBe(false);
  });

  test('bấm Xem hướng dẫn mở link và không tick bài', async () => {
    const mo = jest.spyOn(Linking, 'openURL').mockImplementation(async () => undefined);
    const onDoi = jest.fn();
    await ve(
      <DanhSachBaiTap
        baiTap={[{ id: 'a', ten: 'Squat', soSet: 3, soLan: '8', link: 'https://example.com/x' }]}
        daXong={[]}
        onDoi={onDoi}
      />,
    );
    await fireEvent.press(screen.getByLabelText('Xem hướng dẫn Squat'));
    expect(mo).toHaveBeenCalledWith('https://example.com/x');
    expect(onDoi).not.toHaveBeenCalled();
  });
});
