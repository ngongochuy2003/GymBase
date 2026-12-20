import { cacHangGioChiem, tenNgan, tuanCuaNgay } from '@/features/lo-trinh/utils/lich-tuan';

describe('tuanCuaNgay', () => {
  test('bảy ngày từ thứ Hai đến Chủ nhật, dù ngày chọn là ngày nào trong tuần', () => {
    const tuan = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'];
    expect(tuanCuaNgay('2026-12-14')).toEqual(tuan);
    expect(tuanCuaNgay('2026-12-18')).toEqual(tuan);
    expect(tuanCuaNgay('2026-12-20')).toEqual(tuan);
  });

  test('tuần vắt qua tháng và qua năm', () => {
    expect(tuanCuaNgay('2027-01-01')).toEqual([
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03',
    ]);
  });
});

describe('cacHangGioChiem', () => {
  test.each([
    ['17:00', '18:00', [17]],
    ['17:30', '18:30', [17, 18]],
    ['17:00', '18:01', [17, 18]],
    ['05:00', '05:15', [5]],
    ['23:00', '24:00', [23]],
    ['23:30', '24:00', [23]],
    ['04:30', '05:30', [5]],
    ['09:00', '12:00', [9, 10, 11]],
  ])('%s – %s chiếm hàng giờ %j', (bat, ket, hang) => {
    expect(cacHangGioChiem(bat, ket)).toEqual(hang);
  });

  test('buổi nằm hẳn trước 05:00 không chiếm hàng nào', () => {
    expect(cacHangGioChiem('03:00', '04:30')).toEqual([]);
  });
});

describe('tenNgan', () => {
  test.each([
    ['Nguyễn Mai Anh', 'Anh'],
    ['Đàm Dung', 'Dung'],
    ['  Lan  ', 'Lan'],
    ['', ''],
  ])('%j thành %j', (day, ngan) => {
    expect(tenNgan(day)).toBe(ngan);
  });
});
