import { gioKetThuc, loiGioDoiBuoi } from '@/features/lo-trinh/utils/doi-buoi';

describe('giờ dời buổi tập', () => {
  test.each([
    ['05:00', 60, null],
    ['17:45', 90, null],
    ['23:00', 60, null], // kết thúc đúng 24:00
    ['04:45', 60, 'Giờ bắt đầu là bội số của 15 phút, từ 05:00.'],
    ['17:20', 60, 'Giờ bắt đầu là bội số của 15 phút, từ 05:00.'],
    ['23:15', 60, 'Buổi tập phải kết thúc trước 24:00.'],
  ])('%s, %i phút: %s', (gio, thoiLuong, ketQua) => {
    expect(loiGioDoiBuoi(gio, thoiLuong)).toBe(ketQua);
  });

  test('giờ kết thúc không quá 24:00', () => {
    expect(gioKetThuc('17:30', 60)).toBe('18:30');
    expect(gioKetThuc('23:30', 60)).toBe('24:00');
  });
});
