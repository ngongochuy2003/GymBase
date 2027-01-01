import type { CuocTroChuyen, SuKienCamXucThayDoi, SuKienTinNhanThayDoi, ThanhVienNhom, TinNhan } from '../types';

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
      ? {
          ...t,
          da_xoa: true,
          noi_dung: null,
          tep_tin_id: null,
          loai_tep: null,
          cam_xuc: [],
          thu_tu_thay_doi: suKien.thu_tu_thay_doi,
        }
      : t,
  );
}

/** Áp `CamXucThayDoi`: chỉ khi số mới lớn hơn số đang có. */
export function apCamXuc(hienCo: readonly TinNhan[], suKien: SuKienCamXucThayDoi): TinNhan[] {
  return hienCo.map((t) =>
    t.id === suKien.id && suKien.thu_tu_thay_doi > t.thu_tu_thay_doi
      ? { ...t, cam_xuc: suKien.cam_xuc, thu_tu_thay_doi: suKien.thu_tu_thay_doi }
      : t,
  );
}

const XEM_TRUOC_TEP = { anh: 'Ảnh', video: 'Video', ghi_am: 'Tin nhắn thoại' } as const;

/** Dòng xem trước trong danh sách hội thoại, khớp với server: tin chỉ có tệp thì ghi loại tệp. */
export function xemTruocTin(tin: TinNhan): string | null {
  return tin.noi_dung || (tin.loai_tep ? XEM_TRUOC_TEP[tin.loai_tep] : null);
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

/** Hội thoại là Nhóm chat (thiếu trường loại thì coi là chat 1-1). */
export function laNhomChat(h: Pick<CuocTroChuyen, 'loai_cuoc_tro_chuyen'> | undefined): boolean {
  return h?.loai_cuoc_tro_chuyen === 'nhom';
}

/** Những thành viên (trừ người gửi và tôi) đã xem đến sau lúc tin được gửi. */
export function nguoiDaXemTin(thanhViens: readonly ThanhVienNhom[], tin: TinNhan): ThanhVienNhom[] {
  const gui = new Date(tin.ngay_gui).getTime();
  return thanhViens.filter(
    (tv) =>
      !tv.la_toi &&
      tv.tai_khoan_id !== tin.nguoi_gui_id &&
      tv.ngay_doc_den !== null &&
      new Date(tv.ngay_doc_den).getTime() >= gui,
  );
}

export const TEN_THANH_VIEN_CU = 'Thành viên cũ';

/** Tên hiện trên tin của người khác trong nhóm; người đã rời không còn trong danh sách thành viên. */
export function tenNguoiGui(thanhViens: readonly ThanhVienNhom[] | undefined, id: string): string {
  const ten = thanhViens?.find((t) => t.tai_khoan_id === id)?.ten_hien_thi;
  return ten || TEN_THANH_VIEN_CU;
}

export const SO_HOI_THOAI_MOT_TRANG = 50;
