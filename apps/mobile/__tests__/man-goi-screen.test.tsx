import { render, screen } from '@testing-library/react-native';
import { ManGoiScreen } from '@/features/cuoc-goi/screens/man-goi-screen';

let mockTrangThai: Record<string, unknown>;
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));
jest.mock('@/features/cuoc-goi/runtime', () => ({
  layBoDieuKhienCuocGoi: () => ({ layPhong: () => undefined }),
  useCuocGoi: () => mockTrangThai,
}));
jest.mock('@/features/cuoc-goi/components/video-cuoc-goi', () => ({ VideoCuocGoi: () => null }));
jest.mock('@/features/cuoc-goi/components/luoi-nguoi-goi', () => ({ LuoiNguoiGoi: () => null }));
jest.mock('@/features/tin-nhan', () => ({
  laNhomChat: () => false,
  useHoiThoai: () => ({}),
  useThanhVienNhom: () => ({}),
}));

it('cuộc gọi xong, trạng thái đã về rỗng khi màn còn đang đóng: vẫn giữ tên và kết quả (P17-09)', async () => {
  mockTrangThai = {
    pha: 'ket_thuc',
    ketQua: 'tu_choi',
    tenDoiPhuong: 'Ngô Thị Hai',
    loai: 'thoai',
    mic: true,
    camera: false,
  };
  const { rerender } = await render(<ManGoiScreen />);
  expect(screen.getByText('Ngô Thị Hai')).toBeTruthy();

  mockTrangThai = { pha: 'khong', mic: true, camera: false };
  await rerender(<ManGoiScreen />);

  expect(screen.getByText('Ngô Thị Hai')).toBeTruthy();
  expect(screen.getByText('Đã bị từ chối')).toBeTruthy();
  expect(screen.queryByText('Cuộc gọi')).toBeNull();
});
