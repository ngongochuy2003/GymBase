import { fireEvent, render, screen } from '@testing-library/react-native';
import { thanhTheCuaToi, type TheCuaToiDto } from '@/features/lo-trinh/api/lo-trinh-api';
import { TheLoTrinhCuaToi } from '@/features/lo-trinh/components/the-lo-trinh-cua-toi';
import { taoDuLieuMau } from '@/features/lo-trinh/data/seed';
import { AppProviders } from '@/providers/app-providers';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));

describe('TheLoTrinhCuaToi', () => {
  test('dưới tên lộ trình có tên PT phụ trách', async () => {
    const lo = taoDuLieuMau(new Date()).cuaToi[0];
    if (!lo) throw new Error('thiếu lộ trình mẫu');
    await render(
      <AppProviders>
        <TheLoTrinhCuaToi loTrinh={lo} />
      </AppProviders>,
    );
    expect(screen.getByText('Tăng 10 kg trong 3 tháng')).toBeTruthy();
    expect(screen.getByText('PT Trần Đức Anh')).toBeTruthy();
    // Số % là thời gian đã qua, không phải kết quả tập.
    expect(screen.getByText(`Thời gian đã qua: ${lo.tienDo}%`)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Tăng 10 kg trong 3 tháng' }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/chi-tiet-lo-trinh',
      params: { id: lo.id },
    });
  });

  test('thẻ đã kết thúc hiện kết quả và lý do đóng; thẻ đang chạy không có dòng lý do', async () => {
    const lo = taoDuLieuMau(new Date()).cuaToi[0];
    if (!lo) throw new Error('thiếu lộ trình mẫu');
    await render(
      <AppProviders>
        <TheLoTrinhCuaToi
          loTrinh={{ ...lo, trangThai: 'that_bai', lyDoDong: 'Chấn thương đầu gối' }}
        />
      </AppProviders>,
    );
    expect(screen.getByText('Thất bại')).toBeTruthy();
    expect(screen.getByText('Lý do đóng: Chấn thương đầu gối')).toBeTruthy();
  });

  test('ảnh bìa từ API đi vào thẻ, không có thì để trống', () => {
    const dto: TheCuaToiDto = {
      id: 'lt',
      ten_lo_trinh: 'Tăng cơ',
      loai_lo_trinh: 'don',
      trang_thai: 'dang_hoat_dong',
      tu_tao: false,
      ngay_bat_dau: '2026-12-01',
      ngay_ket_thuc: '2027-01-04',
      so_tuan: 5,
      tuan_hien_tai: 1,
      tien_do: 3,
      ly_do_dong: null,
      anh_bia_url: 'https://x/bia.jpg',
      pt: null,
    };
    expect(thanhTheCuaToi(dto).anhBia).toBe('https://x/bia.jpg');
    expect(thanhTheCuaToi({ ...dto, anh_bia_url: null }).anhBia).toBeUndefined();
  });

  test('thẻ đang chạy không hiện dòng lý do', async () => {
    const lo = taoDuLieuMau(new Date()).cuaToi[0];
    if (!lo) throw new Error('thiếu lộ trình mẫu');
    await render(
      <AppProviders>
        <TheLoTrinhCuaToi loTrinh={{ ...lo, trangThai: 'dang_hoat_dong', lyDoDong: undefined }} />
      </AppProviders>,
    );
    expect(screen.queryByText(/Lý do đóng/)).toBeNull();
  });
});
