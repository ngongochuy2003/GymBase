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

  test('kết quả xác minh PT mở hồ sơ, thông báo hệ thống mở hộp thư', async () => {
    expect(await duongDanCuaThongBaoAsync(tb('xac_minh_pt', 'ho_so_pt', 'pt1'))).toBe('/ho-so');
    expect(await duongDanCuaThongBaoAsync(tb('he_thong', 'dot_thong_bao', 'd1'))).toBe(
      '/thong-bao',
    );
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

  test('tin nhắn mở đúng hội thoại, thiếu id thì mở danh sách tin nhắn', async () => {
    const chat = { pathname: '/chat', params: { id: 'h1' } };
    expect(await duongDanCuaThongBaoAsync(tb('tin_nhan', 'cuoc_tro_chuyen', 'h1'))).toEqual(chat);
    // Dòng cũ ghi loại đối tượng là tin_nhan nhưng id vẫn là của hội thoại.
    expect(await duongDanCuaThongBaoAsync(tb('tin_nhan', 'tin_nhan', 'h1'))).toEqual(chat);
    expect(await duongDanCuaThongBaoAsync(tb('tin_nhan', 'tin_nhan', null))).toBe('/tin-nhan');
  });

  test.each(['loi_moi_ket_ban', 'chap_nhan_ket_ban'])(
    '%s mở hồ sơ người kia, dòng cũ trỏ tới lời mời thì mở danh sách kết nối',
    async (loai) => {
      expect(await duongDanCuaThongBaoAsync(tb(loai, 'tai_khoan', 'u2'))).toEqual({
        pathname: '/ho-so',
        params: { taiKhoanId: 'u2' },
      });
      expect(await duongDanCuaThongBaoAsync(tb(loai, 'ket_ban', 'loi-moi-1'))).toBe('/danh-sach-ket-noi');
      expect(await duongDanCuaThongBaoAsync(tb(loai, null, null))).toBe('/danh-sach-ket-noi');
    },
  );

  test('thiếu đối tượng, loại chưa hỗ trợ hoặc tra cứu lỗi thì mở màn lộ trình', async () => {
    const loi = async () => {
      throw new Error('mất mạng');
    };
    expect(await duongDanCuaThongBaoAsync(tb('loai_moi_cua_server', 'gi_do', 'x'))).toBe('/route');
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
      lo_trinh_id: null,
      nhiem_vu_id: null,
    });
  });

  test('dòng nhắc giờ trong hộp thư hỏi lộ trình của nhiệm vụ rồi mở màn check-in', async () => {
    const nhacAn = { loai_thong_bao: 'nhac_an', loai_doi_tuong: 'lich_nhiem_vu', doi_tuong_id: 'nv1' };
    const loTrinhCuaNhiemVu = jest.fn(async (): Promise<string | null> => 'lt1');

    expect(await duongDanCuaThongBaoAsync(nhacAn, { loTrinhCuaNhiemVu })).toEqual({
      pathname: '/check-in-bua-an',
      params: { loTrinhId: 'lt1', nhiemVuId: 'nv1' },
    });
    expect(loTrinhCuaNhiemVu).toHaveBeenCalledWith('nv1');

    // Không tìm thấy (nhiệm vụ cũ, lộ trình đã đóng) hoặc tra cứu lỗi thì về màn lộ trình.
    loTrinhCuaNhiemVu.mockResolvedValueOnce(null);
    expect(await duongDanCuaThongBaoAsync(nhacAn, { loTrinhCuaNhiemVu })).toBe('/route');
    loTrinhCuaNhiemVu.mockRejectedValueOnce(new Error('mạng'));
    expect(await duongDanCuaThongBaoAsync(nhacAn, { loTrinhCuaNhiemVu })).toBe('/route');
  });

  test('nhắc giờ trên máy mang mã lộ trình và nhiệm vụ thì mở thẳng màn check-in', async () => {
    const thongBao = thongBaoTuPhanHoi({
      notification: {
        request: {
          content: {
            data: { loai_thong_bao: 'nhac_an', lo_trinh_id: 'lt1', nhiem_vu_id: 'nv1' },
          },
        },
      },
    });
    expect(await duongDanCuaThongBaoAsync(thongBao)).toEqual({
      pathname: '/check-in-bua-an',
      params: { loTrinhId: 'lt1', nhiemVuId: 'nv1' },
    });
    expect(
      await duongDanCuaThongBaoAsync({ ...thongBao, loai_thong_bao: 'nhac_tap' }),
    ).toEqual({
      pathname: '/check-in-buoi-tap',
      params: { loTrinhId: 'lt1', nhiemVuId: 'nv1' },
    });
  });

  test('push không kèm dữ liệu (nhắc giờ trên máy) thì để rỗng và mở màn lộ trình', async () => {
    const thongBao = thongBaoTuPhanHoi({ notification: { request: { content: { data: null } } } });
    expect(thongBao).toEqual({
      loai_thong_bao: '',
      loai_doi_tuong: null,
      doi_tuong_id: null,
      lo_trinh_id: null,
      nhiem_vu_id: null,
    });
    expect(await duongDanCuaThongBaoAsync(thongBao)).toBe('/route');
    expect(thongBaoTuPhanHoi(undefined).doi_tuong_id).toBeNull();
  });
});
