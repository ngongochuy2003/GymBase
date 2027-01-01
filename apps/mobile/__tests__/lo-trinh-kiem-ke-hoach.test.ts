import type { NhiemVuDto } from '@/features/lo-trinh/api/lo-trinh-api';
import type { BuaAnKeHoach, LichTapTheoTuan } from '@/features/lo-trinh/types';
import { loiCanNang } from '@/features/lo-trinh/utils/can-nang-muc-tieu';
import { thanhCongViecNhom } from '@/features/lo-trinh/utils/nhiem-vu';
import { keHoachGuiDi, loiKeHoach } from '@/features/lo-trinh/utils/tao-yeu-cau';

const bua = (phan: Partial<BuaAnKeHoach> = {}): BuaAnKeHoach => ({
  id: 'sang',
  ten: 'Bữa sáng',
  gio: '07:00',
  bat: true,
  ...phan,
});
const KHONG_TAP: LichTapTheoTuan = { chung: [], rieng: {} };
const CO_TAP: LichTapTheoTuan = {
  chung: [
    {
      thu: 1,
      ten: 'Upper A',
      gio: '17:30',
      thoiLuongPhut: 60,
      baiTap: [{ id: 'b', ten: 'Squat', soSet: 3, soLan: '' }],
    },
  ],
  rieng: {},
};

describe('chiều của cân nặng mục tiêu', () => {
  test('giảm mỡ thì đích phải thấp hơn hiện tại, bằng nhau cũng không được', () => {
    expect(loiCanNang('80', '90', 'giam_mo')).toMatch(/thấp hơn cân nặng hiện tại/);
    expect(loiCanNang('80', '80', 'giam_mo')).toMatch(/thấp hơn/);
    expect(loiCanNang('80', '70', 'giam_mo')).toBeUndefined();
  });

  test('tăng cơ thì đích phải cao hơn hiện tại', () => {
    expect(loiCanNang('60', '55', 'tang_co')).toMatch(/cao hơn cân nặng hiện tại/);
    expect(loiCanNang('60', '66.5', 'tang_co')).toBeUndefined();
  });

  test('mục tiêu khác không xét chiều, kể cả tăng sức bền; bỏ trống cả hai thì không có lỗi', () => {
    expect(loiCanNang('60', '55', 'tang_suc_ben')).toBeUndefined();
    expect(loiCanNang('60', '66', 'tang_suc_ben')).toBeUndefined();
    expect(loiCanNang('', '', 'giam_mo')).toBeUndefined();
  });
});

describe('kế hoạch gửi được', () => {
  test('không có bữa, buổi tập hay mục theo dõi nào thì báo lộ trình trống', () => {
    expect(loiKeHoach([bua({ bat: false })], KHONG_TAP, 4, false)?.chu).toMatch(/đang trống/);
  });

  test('có một trong ba thì được', () => {
    expect(loiKeHoach([bua()], KHONG_TAP, 4, false)).toBeUndefined();
    expect(loiKeHoach([], CO_TAP, 4, false)).toBeUndefined();
    expect(loiKeHoach([], KHONG_TAP, 4, true)).toBeUndefined();
  });

  test('bữa đang bật mà tên trống thì báo đúng bữa; bữa đã tắt thì bỏ qua', () => {
    expect(loiKeHoach([bua({ ten: '  ' })], KHONG_TAP, 4, true)).toEqual({
      khoi: 'dinhDuong',
      chu: 'Bữa lúc 07:00: vui lòng nhập tên bữa ăn.',
    });
    expect(loiKeHoach([bua({ ten: '', bat: false })], KHONG_TAP, 4, true)).toBeUndefined();
  });

  test('tên bữa gửi đi đã bỏ khoảng trắng thừa', () => {
    expect(keHoachGuiDi([bua({ ten: ' Bữa xế ' })], KHONG_TAP, 4, new Map()).bua_an).toEqual([
      expect.objectContaining({ ten: 'Bữa xế' }),
    ]);
  });
});

test('lộ trình tự tạo: bữa chưa check-in không ghi "Chờ học viên check-in"', () => {
  const dto: NhiemVuDto = {
    id: 'n',
    loai: 'bua_an',
    tieu_de: 'Bữa trưa',
    gio: '12:00',
    mo_tu: '11:45',
    dong_luc: '17:00',
    trang_thai: 'trong_khung',
    ket_qua: null,
    mo_ta: 'Cơm gà',
    kcal: null,
    nhom_co: null,
    thoi_luong_phut: null,
    so_bai_tap: null,
    thanh_vien_ids: null,
    da_lam_ids: null,
    check_in_id: null,
  };
  expect(thanhCongViecNhom([dto])[0]?.moTa).toBe('Chờ học viên check-in');
  expect(thanhCongViecNhom([dto], true)[0]?.moTa).toBe('Cơm gà');
});
