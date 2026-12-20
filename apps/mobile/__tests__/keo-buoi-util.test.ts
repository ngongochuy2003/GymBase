import type { BuoiLichTapDto } from '@/features/lo-trinh/api/lo-trinh-api';
import {
  caoCacHang,
  coTheKeo,
  huongTuCuon,
  laOCu,
  lyDoTuChoi,
  timODich,
  yDauHang,
} from '@/features/lo-trinh/utils/keo-buoi';

const NGAY = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'];
// Vùng cuộn rộng 448 (cột giờ 48 + 7 cột 57,14), cao 600.
const HINH = { rong: 448, cao: 600, cuonY: 0 };
const buoi = (phan: Partial<BuoiLichTapDto> = {}) =>
  ({ ngay: '2026-12-19', gio_bat_dau: '17:30', thoi_luong_phut: 60, trang_thai_lo_trinh: 'dang_hoat_dong', ...phan }) as BuoiLichTapDto;

describe('kéo buổi trong lưới tuần', () => {
  test.each([
    [49, 1, { ngay: '2026-12-14', gio: '05:00' }],
    [447, 56 * 18 + 1, { ngay: '2026-12-20', gio: '23:00' }],
    [48 + 57.2 * 2 + 1, 56 * 12 + 55, { ngay: '2026-12-16', gio: '17:00' }],
  ])('(%d, %d) rơi vào ô %j', (x, y, o) => {
    expect(timODich(x, y, { ...HINH, cao: 1100 }, NGAY)).toEqual(o);
  });

  test('tính cả phần đã cuộn', () => {
    expect(timODich(100, 10, { ...HINH, cuonY: 56 * 3 }, NGAY)).toEqual({ ngay: '2026-12-14', gio: '08:00' });
  });

  test.each([[10, 100], [100, -1], [100, 2000], [448, 100], [100, 56 * 19]])('(%d, %d) là ngoài lưới', (x, y) => {
    expect(timODich(x, y, { ...HINH, cao: 2000 }, NGAY)).toBeNull();
  });

  test('chỉ buổi sắp tới của ngày sau hôm nay, lộ trình còn chạy, mới kéo được', () => {
    expect(coTheKeo(buoi(), 'sap_toi', '2026-12-18')).toBe(true);
    expect(coTheKeo(buoi(), 'da_qua', '2026-12-18')).toBe(false);
    expect(coTheKeo(buoi(), 'dang_dien_ra', '2026-12-18')).toBe(false);
    expect(coTheKeo(buoi({ ngay: '2026-12-18' }), 'sap_toi', '2026-12-18')).toBe(false);
    expect(coTheKeo(buoi({ trang_thai_lo_trinh: 'hoan_thanh' }), 'sap_toi', '2026-12-18')).toBe(false);
  });

  test('ô cũ là cùng ngày và cùng hàng giờ bắt đầu', () => {
    expect(laOCu(buoi(), { ngay: '2026-12-19', gio: '17:00' })).toBe(true);
    expect(laOCu(buoi(), { ngay: '2026-12-19', gio: '18:00' })).toBe(false);
    expect(laOCu(buoi(), { ngay: '2026-12-20', gio: '17:00' })).toBe(false);
  });

  test('từ chối ô hôm nay, quá khứ và ô làm buổi vượt 24:00', () => {
    expect(lyDoTuChoi(buoi(), { ngay: '2026-12-18', gio: '19:00' }, '2026-12-18')).toBe('Chỉ dời được sang ngày từ ngày mai.');
    expect(lyDoTuChoi(buoi(), { ngay: '2026-12-10', gio: '19:00' }, '2026-12-18')).toBe('Chỉ dời được sang ngày từ ngày mai.');
    expect(lyDoTuChoi(buoi({ thoi_luong_phut: 90 }), { ngay: '2026-12-20', gio: '23:00' }, '2026-12-18')).toBe(
      'Buổi tập phải kết thúc trước 24:00.',
    );
    expect(lyDoTuChoi(buoi(), { ngay: '2026-12-20', gio: '19:00' }, '2026-12-18')).toBeNull();
  });

  test.each([[10, -1], [47, -1], [48, 0], [300, 0], [552, 0], [553, 1], [-5, 0], [650, 0]])('y=%d tự cuộn %d', (y, huong) => {
    expect(huongTuCuon(y, 600)).toBe(huong);
  });
});

describe('hàng giờ cao thay đổi', () => {
  test('caoCacHang: ít buổi thì giữ 56, đông buổi thì cao ra đủ chỗ', () => {
    expect(caoCacHang([0, 1, 2, 3])).toEqual([56, 56, 2 * 40 + 2 + 4, 3 * 40 + 2 * 2 + 4]);
  });

  test('yDauHang cộng dồn chiều cao các hàng phía trên', () => {
    expect(yDauHang([56, 128, 56], 2)).toBe(184);
  });

  test('timODich tìm đúng hàng khi có hàng cao hơn', () => {
    const cacCao = Array.from({ length: 19 }, (_, i) => (i === 1 ? 128 : 56));
    const hinh = { rong: 48 + 7 * 100, cao: 600, cuonY: 0, cacCao };
    const cacNgay = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    // y = 100 vẫn nằm trong hàng 06:00 (56 đến 184).
    expect(timODich(60, 100, hinh, cacNgay)).toEqual({ ngay: 'a', gio: '06:00' });
    // y = 190 đã sang hàng 07:00.
    expect(timODich(60, 190, hinh, cacNgay)).toEqual({ ngay: 'a', gio: '07:00' });
  });
});
