import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { dangKyDonPhien } from './don-phien';

/**
 * Nháp theo khóa (hội thoại, bài viết...) để rời màn rồi quay lại vẫn còn. Chỉ trong bộ nhớ, xóa khi đăng xuất. Đặt về đúng
 * `rong` là bỏ nháp.
 */
export function taoKhoNhap<T>(rong: T) {
  const theoKhoa = new Map<string, T>();
  const nguoiNghe = new Set<() => void>();
  const phat = () => nguoiNghe.forEach((nghe) => nghe());

  const lay = (khoa: string): T => (theoKhoa.has(khoa) ? theoKhoa.get(khoa)! : rong);
  const dat = (khoa: string, giaTri: T) => {
    if (giaTri === rong) theoKhoa.delete(khoa);
    else theoKhoa.set(khoa, giaTri);
    phat();
  };
  const xoaTatCa = () => {
    theoKhoa.clear();
    phat();
  };
  const nghe = (viec: () => void) => {
    nguoiNghe.add(viec);
    return () => void nguoiNghe.delete(viec);
  };
  dangKyDonPhien(xoaTatCa);

  /** Dùng như `useState`. `khoa` đổi giữa chừng (vừa biết khóa thật) thì phần đang gõ theo sang khóa mới. */
  function useNhap(khoa: string): [T, (giaTri: T) => void] {
    const giaTri = useSyncExternalStore(
      nghe,
      () => lay(khoa),
      () => lay(khoa),
    );
    const khoaTruoc = useRef(khoa);
    useEffect(() => {
      const cu = khoaTruoc.current;
      khoaTruoc.current = khoa;
      if (cu === khoa || !theoKhoa.has(cu)) return;
      theoKhoa.set(khoa, lay(cu));
      theoKhoa.delete(cu);
      phat();
    }, [khoa]);
    return [giaTri, useCallback((moi: T) => dat(khoa, moi), [khoa])];
  }

  return { lay, dat, xoaTatCa, useNhap };
}
