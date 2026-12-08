import { khoangTrucY, phanTramMucTieu, soThapPhan } from '@/features/lo-trinh/utils/tien-do';

describe('tính toán tiến độ lộ trình', () => {
  test('soThapPhan dùng dấu phẩy', () => {
    expect(soThapPhan(6.5)).toBe('6,5');
    expect(soThapPhan(60)).toBe('60,0');
  });

  test('phanTramMucTieu đúng cho tăng cân, giảm cân và kẹp trong 0 đến 100', () => {
    expect(phanTramMucTieu(66.5, 60, 70)).toBe(65);
    expect(phanTramMucTieu(77.5, 80, 75)).toBe(50);
    expect(phanTramMucTieu(58, 60, 70)).toBe(0);
    expect(phanTramMucTieu(72, 60, 70)).toBe(100);
    expect(phanTramMucTieu(60, 60, 60)).toBe(100);
  });

  test('khoangTrucY co giãn theo dữ liệu và bao hết điểm đo', () => {
    expect(khoangTrucY([60, 66.5])).toMatchObject({ min: 58, max: 68, buoc: 2 });
    // Dữ liệu hẹp thì bước nhỏ lại, không bị kéo giãn tới một mốc cố định.
    expect(khoangTrucY([70.1, 70.9])).toMatchObject({ min: 70, max: 71, buoc: 0.2 });
    // Dải lớn thì bước lớn hơn.
    expect(khoangTrucY([50, 90])).toMatchObject({ min: 40, max: 100, buoc: 10 });
    // Mọi điểm bằng nhau vẫn có khoảng để vẽ.
    const bang = khoangTrucY([65, 65]);
    expect(bang.min).toBeLessThan(65);
    expect(bang.max).toBeGreaterThan(65);
  });
});
