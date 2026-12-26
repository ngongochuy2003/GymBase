import type { TaoLoTrinhDto } from '../api/lo-trinh-api';
import type { BuaAnKeHoach, LichTapTheoTuan } from '../types';
import { tenBua, xepTheoGio } from './bua-an';
import { buoiTapCuaTuan, tenThu } from './lich-tap';
import { laLinkHopLe } from './link-huong-dan';

const chu = (giaTri: string | undefined) => giaTri?.trim() || undefined;

/**
 * Phần kế hoạch của body tạo lộ trình: chỉ bữa đang bật; lịch tập ghi ra từng tuần (tuần không có buổi thì bỏ).
 * `anh` đổi đường dẫn ảnh trên máy thành `file_id` đã tải lên.
 */
export function keHoachGuiDi(
  buaAn: readonly BuaAnKeHoach[],
  lichTap: LichTapTheoTuan,
  soTuan: number,
  anh: ReadonlyMap<string, string>,
): Pick<TaoLoTrinhDto, 'bua_an' | 'lich_tap'> {
  const anhId = (uri: string | undefined) => (uri ? anh.get(uri) : undefined);
  return {
    bua_an: xepTheoGio(buaAn.filter((b) => b.bat)).map((b) => ({
      ten: tenBua(b),
      gio: b.gio,
      mo_ta: chu(b.moTa),
      kcal: b.kcal,
      anh_tep_tin_id: anhId(b.anh),
    })),
    lich_tap: Array.from({ length: soTuan }, (_, i) => ({
      tuan: i + 1,
      buoi: buoiTapCuaTuan(lichTap, i + 1).map((b) => ({
        thu: b.thu,
        ten: b.ten.trim(),
        gio: b.gio,
        nhom_co: chu(b.nhomCo),
        thoi_luong_phut: b.thoiLuongPhut || undefined,
        bai_tap: (b.baiTap ?? []).map((x) => ({
          ten: x.ten.trim(),
          so_set: x.soSet,
          so_lan: chu(x.soLan),
          link: chu(x.link),
          anh_tep_tin_id: anhId(x.anh),
        })),
      })),
    })).filter((t) => t.buoi.length > 0),
  };
}

/** Lỗi đầu tiên của lịch tập mà API sẽ từ chối, kèm tuần và thứ để biết sửa ở đâu; `undefined` khi gửi được. */
export function loiLichTap(lichTap: LichTapTheoTuan, soTuan: number): string | undefined {
  for (let tuan = 1; tuan <= soTuan; tuan += 1) {
    for (const buoi of buoiTapCuaTuan(lichTap, tuan)) {
      const o = `Tuần ${tuan}, ${tenThu(buoi.thu)}`;
      if (!buoi.ten.trim()) return `${o}: vui lòng nhập tên buổi tập.`;
      if (!buoi.thoiLuongPhut || buoi.thoiLuongPhut < 1 || buoi.thoiLuongPhut > 600) {
        return `${o}: vui lòng nhập thời lượng buổi tập từ 1 đến 600 phút.`;
      }
      if (!buoi.baiTap || buoi.baiTap.length === 0) {
        return `${o}: vui lòng thêm ít nhất một bài tập.`;
      }
      for (const [i, bai] of (buoi.baiTap ?? []).entries()) {
        if (!bai.ten.trim()) return `${o}: vui lòng nhập tên bài tập ${i + 1}.`;
        if (bai.soSet < 1) return `${o}: vui lòng nhập số set cho bài tập ${i + 1}.`;
        if (chu(bai.link) && !laLinkHopLe(chu(bai.link))) {
          return `${o}: vui lòng dán link bắt đầu bằng https:// cho bài tập ${i + 1}.`;
        }
      }
    }
  }
  return undefined;
}

/** Mọi đường dẫn ảnh sẽ được gửi đi, không trùng (một ảnh dùng cho nhiều tuần chỉ tải một lần). */
export function anhCanTaiLen(
  buaAn: readonly BuaAnKeHoach[],
  lichTap: LichTapTheoTuan,
  soTuan: number,
): string[] {
  const buoi = Array.from({ length: soTuan }, (_, i) => buoiTapCuaTuan(lichTap, i + 1)).flat();
  const uri = [
    ...buaAn.filter((b) => b.bat).map((b) => b.anh),
    ...buoi.flatMap((b) => (b.baiTap ?? []).map((x) => x.anh)),
  ];
  return [...new Set(uri.filter((u): u is string => Boolean(u)))];
}
