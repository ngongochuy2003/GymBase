import { luoiThang, ngaySauKhiDoiThang } from '@/features/lo-trinh/utils/lich-thang';

describe('lưới tháng của lịch tập', () => {
  test('tháng 12/2026 bắt đầu từ thứ Hai 30/11 và đủ các tuần, kèm ngày của tháng kề', () => {
    const luoi = luoiThang({ nam: 2026, thang: 12 });

    expect(luoi).toHaveLength(35);
    expect(luoi[0]).toBe('2026-11-30');
    expect(luoi[2]).toBe('2026-12-02');
    expect(luoi[31]).toBe('2026-12-31');
    expect(luoi[34]).toBe('2027-01-03');
  });

  test('tháng bắt đầu đúng thứ Hai thì không có ngày của tháng trước; tháng đủ tuần thì không có ngày sau', () => {
    // 01/06/2026 là thứ Hai nên lưới bắt đầu ngay ngày 1, và 30 ngày chạy hết ở Chủ nhật 05/07.
    const thangSau = luoiThang({ nam: 2026, thang: 6 });
    expect([thangSau[0], thangSau.at(-1), thangSau.length]).toEqual(['2026-06-01', '2026-07-05', 35]);
    // 01/02/2027 là thứ Hai, 28/02/2027 là Chủ nhật: đúng 4 tuần.
    const thangHai = luoiThang({ nam: 2027, thang: 2 });
    expect([thangHai[0], thangHai.at(-1), thangHai.length]).toEqual(['2027-02-01', '2027-02-28', 28]);
  });

  test('tháng cần sáu hàng thì lưới có 42 ô', () => {
    // 01/08/2026 là thứ Bảy và tháng có 31 ngày nên trải qua sáu tuần.
    const luoi = luoiThang({ nam: 2026, thang: 8 });
    expect([luoi.length, luoi[0], luoi.at(-1)]).toEqual([42, '2026-07-27', '2026-09-06']);
  });
});

describe('chọn ngày khi đổi tháng', () => {
  test.each([
    ['2028-01-31', { nam: 2028, thang: 2 }, '2028-02-29'],
    ['2027-01-31', { nam: 2027, thang: 2 }, '2027-02-28'],
    ['2026-12-31', { nam: 2027, thang: 1 }, '2027-01-31'],
    ['2026-03-31', { nam: 2026, thang: 4 }, '2026-04-30'],
    ['2026-12-18', { nam: 2027, thang: 1 }, '2027-01-18'],
    ['2026-12-18', { nam: 2026, thang: 11 }, '2026-11-18'],
  ])('từ %s sang tháng %j chọn %s', (ngay, thang, mong) => {
    expect(ngaySauKhiDoiThang(ngay, thang)).toBe(mong);
  });
});
