import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { AnhDaiDien } from '@/features/lo-trinh/components/anh-nguoi';
import { ChonGio } from '@/features/lo-trinh/components/form/chon-gio';
import { KeHoachDinhDuong } from '@/features/lo-trinh/components/form/ke-hoach-dinh-duong';
import { KeHoachTapLuyen } from '@/features/lo-trinh/components/form/ke-hoach-tap-luyen';
import { KhoiHomNay } from '@/features/lo-trinh/components/khoi-hom-nay';
import type { BuaAnKeHoach } from '@/features/lo-trinh/types';
import { AppProviders } from '@/providers/app-providers';

// Animation chạy trên luồng UI của native; trong test dùng bản giả (xem reanimated-mock.js).
// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), canGoBack: () => true }),
}));

const ve = (con: React.ReactElement) => render(<AppProviders>{con}</AppProviders>);

test('không có ảnh đại diện thì hiện chữ cái đầu của tên, không phải của từ cuối', async () => {
  await ve(<AnhDaiDien ten="Nguyễn Mai Anh" />);
  expect(screen.getByText('N')).toBeTruthy();
});

describe('chọn giờ theo bước 15 phút', () => {
  function Thu() {
    const [gio, setGio] = useState('17:35');
    return <ChonGio gio={gio} onDoi={setGio} tieuDe="Giờ" buocPhut={15} />;
  }

  test.each([
    ['Tăng phút', '17:45'],
    ['Giảm phút', '17:30'],
  ])('giờ lẻ 17:35, "%s" nhảy về mốc %s', async (nut, ketQua) => {
    await ve(<Thu />);
    await fireEvent.press(screen.getByLabelText('Giờ, 17:35'));
    await fireEvent.press(screen.getByLabelText(nut));
    await fireEvent.press(screen.getByLabelText('Xong'));
    expect(screen.getByLabelText(`Giờ, ${ketQua}`)).toBeTruthy();
  });

  test('từ mốc đã chia hết thì vẫn nhảy từng 15 phút và vòng qua 60', async () => {
    await ve(<Thu />);
    await fireEvent.press(screen.getByLabelText('Giờ, 17:35'));
    await fireEvent.press(screen.getByLabelText('Tăng phút'));
    await fireEvent.press(screen.getByLabelText('Tăng phút'));
    await fireEvent.press(screen.getByLabelText('Xong'));
    expect(screen.getByLabelText('Giờ, 17:00')).toBeTruthy();
  });
});

describe('tóm tắt kế hoạch trên form', () => {
  const veBua = (bua: Partial<BuaAnKeHoach>) =>
    ve(
      <KeHoachDinhDuong
        buaAn={[{ id: 'sang', ten: 'Bữa sáng', gio: '07:00', bat: true, ...bua }]}
        onDoi={jest.fn()}
        onMoChiTiet={jest.fn()}
        onThem={jest.fn()}
      />,
    );

  test('bữa chỉ có món vẫn hiện món dù chưa nhập kcal', async () => {
    await veBua({ moTa: 'Yến mạch' });
    expect(screen.getByText('Yến mạch')).toBeTruthy();
  });

  test('bữa có cả kcal và món thì hiện cả hai', async () => {
    await veBua({ moTa: 'Yến mạch', kcal: 550 });
    expect(screen.getByText('~550 kcal • Yến mạch')).toBeTruthy();
  });

  test('bật một ngày tập thì buổi mới có sẵn thời lượng', async () => {
    const onDoiLich = jest.fn();
    await ve(
      <KeHoachTapLuyen
        lich={{ chung: [], rieng: {} }}
        soTuan={4}
        tuanDangSua={1}
        onDoiTuan={jest.fn()}
        onDoiLich={onDoiLich}
        onMoChiTiet={jest.fn()}
      />,
    );
    await fireEvent.press(screen.getByLabelText('Thứ 2'));
    expect(onDoiLich).toHaveBeenCalledWith({
      chung: [expect.objectContaining({ thu: 1, thoiLuongPhut: 60 })],
      rieng: {},
    });
  });
});

test('nhiệm vụ không có mô tả thì nhãn không thừa dấu phẩy', async () => {
  await ve(
    <KhoiHomNay
      loTrinhId="lt"
      nhiemVu={[
        {
          id: 'n',
          loai: 'bua_an',
          tieuDe: 'Bữa sáng – 07:00',
          moTa: '',
          trangThai: 'check_in_ngay',
        },
      ]}
      homNay={new Date()}
    />,
  );
  expect(screen.getByLabelText('Bữa sáng – 07:00')).toBeTruthy();
});
