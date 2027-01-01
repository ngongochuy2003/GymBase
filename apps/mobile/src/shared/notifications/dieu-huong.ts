import type { Href } from 'expo-router';
import type { PhanHoiThongBao } from './notification-adapter';
import type { ThongBaoDto } from './notification.types';

/** Việc cần hỏi server để chọn đúng màn; nơi gọi truyền vào vì phụ thuộc module nghiệp vụ. */
export interface TraCuuDieuHuong {
  /** Check-in là bữa ăn hay buổi tập: hai loại có hai màn chi tiết khác nhau. */
  loaiCheckIn(checkInId: string): Promise<'bua_an' | 'buoi_tap'>;
  /** Người dùng là người quản lý lộ trình (PT hoặc người tự tạo) thì xem màn quản lý, không thì màn tiến độ của học viên. */
  laNguoiQuanLy(loTrinhId: string): Promise<boolean>;
  /** Lộ trình của một nhiệm vụ trong lịch (dòng nhắc giờ trong hộp thư chỉ mang mã nhiệm vụ); không thấy thì `null`. */
  loTrinhCuaNhiemVu(nhiemVuId: string): Promise<string | null>;
}

const MAN_MAC_DINH: Href = '/route';

/** Loại không trỏ tới dữ liệu nào cần tra cứu thì màn nhận cố định: hồ sơ của mình, hoặc hộp thư để đọc đủ nội dung. */
const MAN_CO_DINH: Record<string, Href> = {
  xac_minh_pt: '/ho-so',
  he_thong: '/thong-bao',
};

const LOAI_KET_BAN = ['loi_moi_ket_ban', 'chap_nhan_ket_ban'];

/** Thông tin để chọn màn: thông báo của server, hoặc nhắc giờ đặt trên máy (kèm lộ trình và nhiệm vụ). */
export type ThongTinDieuHuong = Pick<
  ThongBaoDto,
  'loai_thong_bao' | 'loai_doi_tuong' | 'doi_tuong_id'
> & { lo_trinh_id?: string | null; nhiem_vu_id?: string | null };

/** Thông tin điều hướng trong dữ liệu kèm push; thiếu trường nào thì để rỗng. */
export function thongBaoTuPhanHoi(phanHoi: PhanHoiThongBao | undefined): ThongTinDieuHuong {
  const data = phanHoi?.notification?.request?.content?.data;
  const chuoi = (v: unknown) => (typeof v === 'string' && v.length > 0 ? v : null);
  return {
    loai_thong_bao: chuoi(data?.loai_thong_bao) ?? '',
    loai_doi_tuong: chuoi(data?.loai_doi_tuong),
    doi_tuong_id: chuoi(data?.doi_tuong_id),
    lo_trinh_id: chuoi(data?.lo_trinh_id),
    nhiem_vu_id: chuoi(data?.nhiem_vu_id),
  };
}

/** Mã dòng trong hộp thư của push vừa bấm; nhắc giờ đặt trên máy không có. */
export function maThongBaoTuPhanHoi(phanHoi: PhanHoiThongBao | undefined): string | null {
  const ma = phanHoi?.notification?.request?.content?.data?.thong_bao_id;
  return typeof ma === 'string' && ma.length > 0 ? ma : null;
}

/** Màn nhận của từng loại nhắc giờ; thiếu mã lộ trình hoặc nhiệm vụ thì không biết mở màn nào. */
const MAN_CUA_NHAC: Record<string, '/check-in-bua-an' | '/check-in-buoi-tap' | '/ghi-can-nang' | '/ghi-anh-co-the'> = {
  nhac_an: '/check-in-bua-an',
  nhac_tap: '/check-in-buoi-tap',
  nhac_can_nang: '/ghi-can-nang',
  nhac_anh_co_the: '/ghi-anh-co-the',
};

/**
 * Màn hình mở khi bấm một dòng trong hộp thư, theo loại thông báo và đối tượng nó trỏ tới. Thiếu đối tượng, loại chưa
 * hỗ trợ hoặc tra cứu lỗi (mất mạng) thì mở màn lộ trình như trước.
 */
export async function duongDanCuaThongBaoAsync(
  thongBao: ThongTinDieuHuong,
  traCuu?: Partial<TraCuuDieuHuong>,
): Promise<Href> {
  const { loai_thong_bao: loai, loai_doi_tuong: doiTuong, doi_tuong_id: id } = thongBao;
  const manCoDinh = MAN_CO_DINH[loai];
  if (manCoDinh) return manCoDinh;
  // Nhắc giờ trên máy: mở thẳng màn check-in (hoặc ghi số đo) của nhiệm vụ.
  const manNhac = MAN_CUA_NHAC[loai];
  if (manNhac && thongBao.lo_trinh_id && thongBao.nhiem_vu_id) {
    return {
      pathname: manNhac,
      params: { loTrinhId: thongBao.lo_trinh_id, nhiemVuId: thongBao.nhiem_vu_id },
    };
  }
  // `doi_tuong_id` của thông báo tin nhắn luôn là id hội thoại, kể cả dòng cũ ghi loại đối tượng là `tin_nhan`.
  if (loai === 'tin_nhan') return id ? { pathname: '/chat', params: { id } } : '/tin-nhan';
  if (LOAI_KET_BAN.includes(loai)) {
    // Dòng cũ trỏ tới lời mời (`ket_ban`) nên không biết người kia là ai: mở danh sách kết nối.
    return doiTuong === 'tai_khoan' && id
      ? { pathname: '/ho-so', params: { taiKhoanId: id } }
      : '/danh-sach-ket-noi';
  }
  if (!id) return MAN_MAC_DINH;

  try {
    // Dòng nhắc giờ trong hộp thư: server chỉ ghi mã nhiệm vụ, nên hỏi xem nó thuộc lộ trình nào.
    if (manNhac && doiTuong === 'lich_nhiem_vu') {
      const loTrinhId = await traCuu?.loTrinhCuaNhiemVu?.(id);
      return loTrinhId
        ? { pathname: manNhac, params: { loTrinhId, nhiemVuId: id } }
        : MAN_MAC_DINH;
    }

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
