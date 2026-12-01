import type { NhiemVuDto } from '../api/lo-trinh-api';
import type {
  LoaiNhiemVu,
  MocNhiemVuNhom,
  NhiemVuHomNay,
  NhiemVuNhom,
  TrangThaiNhiemVu,
} from '../types';

const TEN_LOAI: Partial<Record<LoaiNhiemVu, string>> = { buoi_tap: 'Buổi tập' };

/** Dòng phụ dưới tên nhiệm vụ. */
function moTaNhiemVu(dto: NhiemVuDto): string {
  switch (dto.loai) {
    case 'bua_an':
      return dto.kcal ? `≈ ${dto.kcal} kcal` : (dto.mo_ta ?? '');
    case 'buoi_tap':
      return dto.tieu_de;
    case 'can_nang':
      return 'Cập nhật định kỳ';
    case 'anh_co_the':
      return 'So sánh tiến độ';
  }
}

function trangThaiCuaToi(dto: NhiemVuDto): TrangThaiNhiemVu {
  switch (dto.trang_thai) {
    case 'chua_toi_khung':
      return 'chua_check';
    case 'trong_khung':
      return 'check_in_ngay';
    case 'bo_lo':
      return 'khong_hoan_thanh';
    default:
      return dto.ket_qua === 'bo_bua' || dto.ket_qua === 'nghi_tap'
        ? 'khong_hoan_thanh'
        : 'da_check';
  }
}

/** Một dòng của khối "Nhiệm vụ hôm nay" (HV-01). */
export function thanhNhiemVuHomNay(dto: NhiemVuDto): NhiemVuHomNay {
  const ten = TEN_LOAI[dto.loai] ?? dto.tieu_de;
  return {
    id: dto.id,
    loai: dto.loai,
    // Cân nặng, ảnh cơ thể ghi được cả ngày nên không kèm giờ.
    tieuDe: dto.loai === 'bua_an' || dto.loai === 'buoi_tap' ? `${ten} – ${dto.gio}` : ten,
    moTa: moTaNhiemVu(dto),
    trangThai: trangThaiCuaToi(dto),
    boLo: dto.trang_thai === 'bo_lo',
  };
}

const MOC: Partial<Record<NhiemVuDto['trang_thai'], MocNhiemVuNhom>> = {
  chua_toi_khung: 'sap_toi',
  bo_lo: 'qua_han',
};

/** Một dòng "Công việc hôm nay" của cả lộ trình (PT-03). */
export function thanhNhiemVuNhom(dto: NhiemVuDto): NhiemVuNhom {
  return {
    id: dto.id,
    loai: dto.loai,
    tieuDe: TEN_LOAI[dto.loai] ?? dto.tieu_de,
    moTa:
      dto.loai === 'buoi_tap' || dto.loai === 'can_nang' || dto.loai === 'anh_co_the'
        ? moTaNhiemVu(dto)
        : 'Chờ học viên check-in',
    gio: dto.gio,
    moc: MOC[dto.trang_thai] ?? 'cho_check_in',
    daCheckIn: dto.da_lam_ids ?? [],
    apDung: dto.thanh_vien_ids ?? undefined,
  };
}
