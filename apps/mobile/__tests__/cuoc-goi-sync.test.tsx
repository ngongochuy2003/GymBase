import { render } from '@testing-library/react-native';
import { CuocGoiSync } from '@/features/cuoc-goi/cuoc-goi-sync';

const mockKetThuc = jest.fn(async () => undefined);
const mockGoDangKy = jest.fn();
jest.mock('@/features/cuoc-goi/runtime', () => ({
  batDauHeThongCuocGoi: () => mockGoDangKy,
  layBoDieuKhienCuocGoi: () => ({ ketThuc: mockKetThuc, doiChieu: jest.fn() }),
  useCuocGoi: () => ({ pha: 'dang_noi', mic: true, camera: false }),
}));
jest.mock('@/features/cuoc-goi/components/man-goi-den', () => ({ ManGoiDen: () => null }));
jest.mock('expo-router', () => ({
  usePathname: () => '/cuoc-goi',
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));

it('phiên kết thúc giữa cuộc gọi: rời cuộc gọi để không còn mở micro', async () => {
  const { unmount } = await render(<CuocGoiSync />);
  expect(mockKetThuc).not.toHaveBeenCalled();

  await unmount();

  expect(mockKetThuc).toHaveBeenCalledTimes(1);
  expect(mockGoDangKy).toHaveBeenCalledTimes(1);
});
