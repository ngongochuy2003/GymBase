import { duongDanCuaThongBaoAsync, thongBaoTuPhanHoi } from '@/shared/notifications/dieu-huong';

const tb = (
  loai_thong_bao: string,
  loai_doi_tuong: string | null,
  doi_tuong_id: string | null,
) => ({
  loai_thong_bao,
  loai_doi_tuong,
  doi_tuong_id,
});

describe('duongDanCuaThongBaoAsync', () => {
  test('lời mời mở màn lời mời của lộ trình', async () => {
    expect(await duongDanCuaThongBaoAsync(tb('loi_moi_lo_trinh', 'lo_trinh', 'lt1'))).toEqual({
      pathname: '/loi-moi-lo-trinh',
      params: { id: 'lt1' },
    });
  });

  test('cập nhật lộ trình: người quản lý vào màn quản lý, học viên vào màn tiến độ', async () => {
    const thongBao = tb('cap_nhat_lo_trinh', 'lo_trinh', 'lt1');
    expect(await duongDanCuaThongBaoAsync(thongBao, { laNguoiQuanLy: async () => true })).toEqual({
      pathname: '/chi-tiet-hoc-vien',
      params: { id: 'lt1' },
    });
    expect(await duongDanCuaThongBaoAsync(thongBao, { laNguoiQuanLy: async () => false })).toEqual({
      pathname: '/chi-tiet-lo-trinh',
      params: { id: 'lt1' },
    });
  });

  test('PT được báo check-in mới thì vào thẳng màn đánh giá', async () => {
    expect(await duongDanCuaThongBaoAsync(tb('check_in', 'nhat_ky_hoat_dong', 'ci1'))).toEqual({
      pathname: '/danh-gia-check-in',
      params: { checkInId: 'ci1' },
    });
  });

  test('học viên được báo đánh giá: bữa ăn và buổi tập mở hai màn chi tiết khác nhau', async () => {
    const thongBao = tb('danh_gia', 'nhat_ky_hoat_dong', 'ci1');
    expect(await duongDanCuaThongBaoAsync(thongBao, { loaiCheckIn: async () => 'bua_an' })).toEqual(
      {
        pathname: '/chi-tiet-check-in',
        params: { checkInId: 'ci1' },
      },
    );
    expect(
      await duongDanCuaThongBaoAsync(thongBao, { loaiCheckIn: async () => 'buoi_tap' }),
    ).toEqual({
      pathname: '/chi-tiet-check-in-buoi-tap',
      params: { checkInId: 'ci1' },
    });
  });

  test('thiếu đối tượng, loại chưa hỗ trợ hoặc tra cứu lỗi thì mở màn lộ trình', async () => {
    const loi = async () => {
      throw new Error('mất mạng');
    };
    expect(await duongDanCuaThongBaoAsync(tb('tin_nhan', 'tin_nhan', null))).toBe('/route');
    expect(await duongDanCuaThongBaoAsync(tb('tin_nhan', 'tin_nhan', 'x'))).toBe('/route');
    expect(
      await duongDanCuaThongBaoAsync(tb('danh_gia', 'nhat_ky_hoat_dong', 'ci1'), {
        loaiCheckIn: loi,
      }),
    ).toBe('/route');
    expect(
      await duongDanCuaThongBaoAsync(tb('cap_nhat_lo_trinh', 'lo_trinh', 'lt1'), {
        laNguoiQuanLy: loi,
      }),
    ).toBe('/route');
  });
});

describe('thongBaoTuPhanHoi', () => {
  test('lấy loại và đối tượng từ dữ liệu kèm push', () => {
    const phanHoi = {
      notification: {
        request: {
          content: {
            data: {
              loai_thong_bao: 'danh_gia',
              loai_doi_tuong: 'nhat_ky_hoat_dong',
              doi_tuong_id: 'ci1',
            },
          },
        },
      },
    };
    expect(thongBaoTuPhanHoi(phanHoi)).toEqual({
      loai_thong_bao: 'danh_gia',
      loai_doi_tuong: 'nhat_ky_hoat_dong',
      doi_tuong_id: 'ci1',
    });
  });

  test('push không kèm dữ liệu (nhắc giờ trên máy) thì để rỗng và mở màn lộ trình', async () => {
    const thongBao = thongBaoTuPhanHoi({ notification: { request: { content: { data: null } } } });
    expect(thongBao).toEqual({ loai_thong_bao: '', loai_doi_tuong: null, doi_tuong_id: null });
    expect(await duongDanCuaThongBaoAsync(thongBao)).toBe('/route');
    expect(thongBaoTuPhanHoi(undefined).doi_tuong_id).toBeNull();
  });
});
