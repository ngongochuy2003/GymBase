import { useSyncExternalStore } from 'react';

/**
 * Số hiện trên chấm của từng tab (theo id trong `MAIN_TABS`). Module nghiệp vụ đặt số, thanh tab chỉ đọc, nên
 * `shared` không phải phụ thuộc vào module nào.
 */
let huyHieu: Readonly<Record<string, number>> = {};
const nguoiNghe = new Set<() => void>();

export function datHuyHieuTab(tabId: string, so: number) {
  if ((huyHieu[tabId] ?? 0) === so) return;
  huyHieu = { ...huyHieu, [tabId]: so };
  nguoiNghe.forEach((n) => n());
}

export function useHuyHieuTab(tabId: string): number {
  return useSyncExternalStore(
    (callback) => {
      nguoiNghe.add(callback);
      return () => {
        nguoiNghe.delete(callback);
      };
    },
    () => huyHieu[tabId] ?? 0,
    () => 0,
  );
}
