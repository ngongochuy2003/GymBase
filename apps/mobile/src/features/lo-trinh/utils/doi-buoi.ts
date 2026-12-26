const PHUT_BOI_SO = 15;
const PHUT_SOM_NHAT = 5 * 60;
const PHUT_CUA_NGAY = 24 * 60;
const THOI_LUONG_TOI_DA = 600;

const phut = (gio: string) => {
  const [h = 0, m = 0] = gio.split(':').map(Number);
  return h * 60 + m;
};

/** Giờ bắt đầu của buổi dời: bội số của 15 phút, từ 05:00, và giờ kết thúc không quá 24:00. */
export function loiGioDoiBuoi(gio: string, thoiLuongPhut: number): string | null {
  const bd = phut(gio);
  if (bd % PHUT_BOI_SO !== 0 || bd < PHUT_SOM_NHAT) return 'Giờ bắt đầu là bội số của 15 phút, từ 05:00.';
  if (thoiLuongPhut < 1 || thoiLuongPhut > THOI_LUONG_TOI_DA)
    return `Thời lượng buổi tập từ 1 đến ${THOI_LUONG_TOI_DA} phút.`;
  if (bd + thoiLuongPhut > PHUT_CUA_NGAY) return 'Buổi tập phải kết thúc trước 24:00.';
  return null;
}

/** Giờ kết thúc `HH:mm` (tối đa `24:00`) của buổi bắt đầu lúc `gio`. */
export function gioKetThuc(gio: string, thoiLuongPhut: number): string {
  const kt = Math.min(phut(gio) + thoiLuongPhut, PHUT_CUA_NGAY);
  return `${String(Math.floor(kt / 60)).padStart(2, '0')}:${String(kt % 60).padStart(2, '0')}`;
}
