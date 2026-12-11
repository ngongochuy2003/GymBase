import type { BanSuaDto } from '../api/lo-trinh-api';
import type { MucTheoDoi } from '../components/form/theo-doi-dinh-ky';
import type { BuaAnKeHoach, BuoiTapTuan } from '../types';

/** Đổi cặp `file_id` và URL của một ảnh server trả thành đường dẫn form giữ; không có ảnh thì `undefined`. */
export type NhanAnh = (id: string | null, url: string | null) => string | undefined;

export function thanhBuaAn(buaAn: BanSuaDto['bua_an'], anh: NhanAnh): BuaAnKeHoach[] {
  return buaAn.map((b, i) => ({
    id: `bua-${i}`,
    ten: b.ten,
    gio: b.gio,
    bat: true,
    moTa: b.mo_ta ?? undefined,
    kcal: b.kcal ?? undefined,
    anh: anh(b.anh_tep_tin_id, b.anh_url),
  }));
}

/** Các buổi tập của tuần `so`; server không trả tuần đó là tuần không có buổi. */
export function thanhBuoiCuaTuan(
  lichTap: BanSuaDto['lich_tap'],
  so: number,
  anh: NhanAnh,
): BuoiTapTuan[] {
  return (lichTap.find((t) => t.tuan === so)?.buoi ?? []).map((b) => ({
    thu: b.thu,
    ten: b.ten,
    gio: b.gio,
    nhomCo: b.nhom_co ?? undefined,
    thoiLuongPhut: b.thoi_luong_phut ?? undefined,
    baiTap: b.bai_tap.map((x, i) => ({
      id: `bt-${so}-${b.thu}-${i}`,
      ten: x.ten,
      soSet: x.so_set,
      soLan: x.so_lan ?? '',
      link: x.link ?? undefined,
      anh: anh(x.anh_tep_tin_id, x.anh_url),
    })),
  }));
}

export function thanhTheoDoi(dto: Pick<BanSuaDto, 'can_nang_moi_tuan' | 'anh_moi_may_tuan'>): {
  canNang: MucTheoDoi;
  anhCoThe: MucTheoDoi;
} {
  return {
    canNang: { bat: dto.can_nang_moi_tuan !== null, tanSuat: String(dto.can_nang_moi_tuan ?? 2) },
    anhCoThe: { bat: dto.anh_moi_may_tuan !== null, tanSuat: String(dto.anh_moi_may_tuan ?? 2) },
  };
}
