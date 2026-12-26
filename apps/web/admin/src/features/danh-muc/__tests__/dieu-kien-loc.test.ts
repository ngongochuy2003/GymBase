import { formatFilter } from '@gymbase/web-shared/api';
import { describe, expect, it } from 'vitest';
import { taoBoLoc } from '../lib/dieu-kien-loc';

const loc = (dieuKien: Partial<Parameters<typeof taoBoLoc>[0]>) =>
  formatFilter(
    taoBoLoc({ loai: 'khu_vuc', capTrenId: '', tinhTrang: '', search: '', ...dieuKien }),
  );

describe('taoBoLoc', () => {
  it('loại một cấp: chỉ lọc theo loại và tình trạng', () => {
    expect(loc({ loai: 'muc_tieu_tap_luyen', tinhTrang: 'false' })).toBe(
      'ma_dinh_danh:eq:muc_tieu_tap_luyen,tinh_trang:eq:false',
    );
  });

  it('khu vực: mặc định hiện tỉnh, mở tỉnh thì hiện phường', () => {
    expect(loc({})).toBe('ma_dinh_danh:eq:khu_vuc,cap:eq:1');
    expect(loc({ capTrenId: 'a1' })).toBe('ma_dinh_danh:eq:khu_vuc,danh_muc_cap_tren_id:eq:a1');
  });

  it('khu vực: tìm kiếm thì tìm ở mọi cấp', () => {
    expect(loc({ search: 'Ba Đình' })).toBe('ma_dinh_danh:eq:khu_vuc');
  });
});
