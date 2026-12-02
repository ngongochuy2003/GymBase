import type { Href } from 'expo-router';
import type { PhanHoiThongBao } from './notification-adapter';
import type { ThongBaoDto } from './notification.types';

/** Việc cần hỏi server để chọn đúng màn; nơi gọi truyền vào vì phụ thuộc module nghiệp vụ. */
export interface TraCuuDieuHuong {
  /** Check-in là bữa ăn hay buổi tập: hai loại có hai màn chi tiết khác nhau. */
  loaiCheckIn(checkInId: string): Promise<'bua_an' | 'buoi_tap'>;
  /** Người dùng là người quản lý lộ trình (PT hoặc người tự tạo) thì xem màn quản lý, không thì màn tiến độ của học viên. */
  laNguoiQuanLy(loTrinhId: string): Promise<boolean>;
}

const MAN_MAC_DINH: Href = '/route';

/** Thông tin điều hướng trong dữ liệu kèm push; thiếu trường nào thì để rỗng. */
export function thongBaoTuPhanHoi(
  phanHoi: PhanHoiThongBao | undefined,
): Pick<ThongBaoDto, 'loai_thong_bao' | 'loai_doi_tuong' | 'doi_tuong_id'> {
  const data = phanHoi?.notification?.request?.content?.data;
  const chuoi = (v: unknown) => (typeof v === 'string' && v.length > 0 ? v : null);
  return {
    loai_thong_bao: chuoi(data?.loai_thong_bao) ?? '',
    loai_doi_tuong: chuoi(data?.loai_doi_tuong),
    doi_tuong_id: chuoi(data?.doi_tuong_id),
  };
}

/**
 * Màn hình mở khi bấm một dòng trong hộp thư, theo loại thông báo và đối tượng nó trỏ tới. Thiếu đối tượng, loại chưa
 * hỗ trợ hoặc tra cứu lỗi (mất mạng) thì mở màn lộ trình như trước.
 */
export async function duongDanCuaThongBaoAsync(
  thongBao: Pick<ThongBaoDto, 'loai_thong_bao' | 'loai_doi_tuong' | 'doi_tuong_id'>,
  traCuu?: Partial<TraCuuDieuHuong>,
): Promise<Href> {
  const { loai_thong_bao: loai, loai_doi_tuong: doiTuong, doi_tuong_id: id } = thongBao;
  if (!id) return MAN_MAC_DINH;

  try {
    if (doiTuong === 'lo_trinh') {
      if (loai === 'loi_moi_lo_trinh') return { pathname: '/loi-moi-lo-trinh', params: { id } };
      if (!traCuu?.laNguoiQuanLy) return MAN_MAC_DINH;
      return (await traCuu.laNguoiQuanLy(id))
        ? { pathname: '/chi-tiet-hoc-vien', params: { id } }
        : { pathname: '/chi-tiet-lo-trinh', params: { id } };
    }

    if (doiTuong === 'nhat_ky_hoat_dong') {
      // PT được báo có check-in mới thì vào thẳng màn đánh giá.
      if (loai === 'check_in') return { pathname: '/danh-gia-check-in', params: { checkInId: id } };
      if (loai === 'danh_gia' && traCuu?.loaiCheckIn) {
        const pathname =
          (await traCuu.loaiCheckIn(id)) === 'bua_an'
            ? '/chi-tiet-check-in'
            : '/chi-tiet-check-in-buoi-tap';
        return { pathname, params: { checkInId: id } };
      }
    }
  } catch {
    // Tra cứu lỗi thì vẫn mở được một màn, hơn là bấm mà không có gì xảy ra.
  }
  return MAN_MAC_DINH;
}
