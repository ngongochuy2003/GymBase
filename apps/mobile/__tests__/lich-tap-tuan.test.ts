import { gioDauLuoi, tenNgan, tuanCuaNgay, xepBuoiTrongNgay } from '@/features/lo-trinh/utils/lich-tuan';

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

const b = (gio_bat_dau: string, gio_ket_thuc: string) => ({ gio_bat_dau, gio_ket_thuc });

describe('xepBuoiTrongNgay', () => {
  test('buổi vắt qua hai hàng giờ là một khối liền theo phút thật', () => {
    expect(xepBuoiTrongNgay([b('17:30', '18:30')])).toEqual([
      { buoi: b('17:30', '18:30'), batDau: 1050, ketThuc: 1110, lan: 0, soLan: 1 },
    ]);
  });

  test('buổi nối đuôi nhau không trùng giờ nên mỗi buổi chiếm đủ bề rộng', () => {
    const kq = xepBuoiTrongNgay([b('17:00', '18:00'), b('18:00', '19:00')]);
    expect(kq.map((k) => [k.lan, k.soLan])).toEqual([
      [0, 1],
      [0, 1],
    ]);
  });

  test('buổi trùng giờ đứng cạnh nhau, chia đều theo số làn của cụm', () => {
    const kq = xepBuoiTrongNgay([b('17:00', '18:00'), b('17:30', '18:30'), b('17:45', '18:15')]);
    expect(kq.map((k) => [k.buoi.gio_bat_dau, k.lan, k.soLan])).toEqual([
      ['17:00', 0, 3],
      ['17:30', 1, 3],
      ['17:45', 2, 3],
    ]);
  });

  test('cụm trùng giờ khác nhau có số làn riêng; làn trống được dùng lại', () => {
    const kq = xepBuoiTrongNgay([b('08:00', '09:00'), b('08:30', '09:30'), b('09:00', '10:00'), b('12:00', '13:00')]);
    // 09:00–10:00 nối tiếp 08:00–09:00 nên vào lại làn 0; buổi 12:00 ở cụm riêng.
    expect(kq.map((k) => [k.buoi.gio_bat_dau, k.lan, k.soLan])).toEqual([
      ['08:00', 0, 2],
      ['08:30', 1, 2],
      ['09:00', 0, 2],
      ['12:00', 0, 1],
    ]);
  });

  test.each([
    ['04:30', '05:30', 300, 330],
    ['23:30', '24:00', 1410, 1440],
  ])('%s – %s bị cắt vào khung 05:00–24:00', (bat, ket, batDau, ketThuc) => {
    const [k] = xepBuoiTrongNgay([b(bat, ket)]);
    expect([k?.batDau, k?.ketThuc]).toEqual([batDau, ketThuc]);
  });

  test('buổi nằm hẳn ngoài khung thì bỏ', () => {
    expect(xepBuoiTrongNgay([b('03:00', '04:30')])).toEqual([]);
  });

  test('lưới mở sớm hơn thì giữ đủ buổi trước 05:00', () => {
    expect(xepBuoiTrongNgay([b('03:30', '04:30')], 3)).toEqual([
      { buoi: b('03:30', '04:30'), batDau: 210, ketThuc: 270, lan: 0, soLan: 1 },
    ]);
  });
});

describe('gioDauLuoi', () => {
  test.each([
    [[], 5],
    [[b('07:00', '08:00')], 5],
    [[b('07:00', '08:00'), b('04:30', '05:30')], 4],
    [[b('00:15', '01:00')], 0],
  ])('%j bắt đầu từ hàng %d giờ', (cacBuoi, gio) => {
    expect(gioDauLuoi(cacBuoi)).toBe(gio);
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
