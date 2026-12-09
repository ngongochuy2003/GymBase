import type { SuKienTinNhanThayDoi, TinNhan } from '../types';

/** Số thứ tự lớn nhất đang có; 0 khi chưa có tin. */
export function thuTuCuoi(tins: readonly TinNhan[]): number {
  return tins.reduce((max, t) => Math.max(max, t.thu_tu), 0);
}

/** Mốc tải bù: số thay đổi lớn nhất đã áp. */
export function thuTuThayDoiCuoi(tins: readonly TinNhan[]): number {
  return tins.reduce((max, t) => Math.max(max, t.thu_tu_thay_doi), 0);
}

/**
 * Gộp tin mới vào danh sách (tăng dần theo `thu_tu`). Khử trùng theo `id`; tin đã có chỉ bị thay khi bản mới có
 * `thu_tu_thay_doi` lớn hơn, nên sự kiện đến trùng hoặc đảo thứ tự không làm lùi trạng thái.
 */
export function gopTin(hienCo: readonly TinNhan[], moi: readonly TinNhan[]): TinNhan[] {
  const theoId = new Map(hienCo.map((t) => [t.id, t]));
  for (const tin of moi) {
    const cu = theoId.get(tin.id);
    if (!cu || tin.thu_tu_thay_doi > cu.thu_tu_thay_doi) theoId.set(tin.id, tin);
  }
  return [...theoId.values()].sort((a, b) => a.thu_tu - b.thu_tu);
}

/**
 * Sự kiện thay đổi số `thuTuThayDoi` mà đang có `daCo` là liền kề hay trùng; lớn hơn `daCo + 1` nghĩa là nhảy số,
 * phải tải bù (mọi thay đổi trong hội thoại chung một bộ đếm).
 */
export function biNhaySo(daCo: number, thuTuThayDoi: number): boolean {
  return daCo > 0 && thuTuThayDoi > daCo + 1;
}

/** Áp `TinNhanThayDoi` (thu hồi): chỉ khi tin có trong danh sách và số mới lớn hơn số đang có. */
export function apThayDoi(hienCo: readonly TinNhan[], suKien: SuKienTinNhanThayDoi): TinNhan[] {
  return hienCo.map((t) =>
    t.id === suKien.id && suKien.thu_tu_thay_doi > t.thu_tu_thay_doi
      ? { ...t, da_xoa: true, noi_dung: null, thu_tu_thay_doi: suKien.thu_tu_thay_doi }
      : t,
  );
}

/** Tin cuối cùng của tôi mà đối phương đã xem (gửi không sau mốc đọc); `undefined` nếu chưa có. */
export function tinDaXemCuoi(
  tins: readonly TinNhan[],
  docDen: string | null | undefined,
): TinNhan | undefined {
  if (!docDen) return undefined;
  const moc = new Date(docDen).getTime();
  if (Number.isNaN(moc)) return undefined;
  return [...tins]
    .reverse()
    .find((t) => t.la_cua_toi && !t.da_xoa && new Date(t.ngay_gui).getTime() <= moc);
}
