import {
  chuanHoaCanNangDangNhap,
  docCanNang,
  loiCanNang,
  mucTieuCoCanNang,
} from '@/features/lo-trinh/utils/can-nang-muc-tieu';

describe('mucTieuCoCanNang', () => {
  it('chỉ mục tiêu có chữ tăng hoặc giảm mới có ô cân nặng', () => {
    expect(mucTieuCoCanNang('Tăng cơ')).toBe(true);
    expect(mucTieuCoCanNang('Giảm mỡ')).toBe(true);
    expect(mucTieuCoCanNang('Duy trì vóc dáng')).toBe(false);
    expect(mucTieuCoCanNang(undefined)).toBe(false);
  });
});

describe('chuanHoaCanNangDangNhap', () => {
  it('nhận dấu phẩy, bỏ ký tự lạ và chỉ giữ một dấu thập phân', () => {
    expect(chuanHoaCanNangDangNhap('72,5')).toBe('72,5');
    expect(chuanHoaCanNangDangNhap('72.5')).toBe('72,5');
    expect(chuanHoaCanNangDangNhap('7a2.5.1')).toBe('72,51');
    expect(chuanHoaCanNangDangNhap('1234567')).toBe('12345');
  });
});

describe('docCanNang và loiCanNang', () => {
  it('đọc số trong khoảng 20 đến 300', () => {
    expect(docCanNang('65')).toBe(65);
    expect(docCanNang('68,5')).toBe(68.5);
    expect(docCanNang('68.5')).toBe(68.5);
    expect(docCanNang('10')).toBeUndefined();
    expect(docCanNang('500')).toBeUndefined();
    expect(docCanNang('')).toBeUndefined();
  });

  it('để trống cả hai thì không lỗi, nhập một ô hoặc sai khoảng thì lỗi', () => {
    expect(loiCanNang('', '')).toBeUndefined();
    expect(loiCanNang('72.5', '65')).toBeUndefined();
    expect(loiCanNang('72.5', '')).toBeDefined();
    expect(loiCanNang('10', '65')).toBeDefined();
  });
});
