import type { Href, ImperativeRouter } from 'expo-router';

/** Màn gốc của thanh tab, mỗi màn chỉ có một bản trong `(tabs)`. */
const MAN_TAB: ReadonlySet<string> = new Set(['/home', '/route', '/tin-nhan', '/profile']);

/** Hai lần chạm cách nhau dưới chừng này (ms) vào cùng một chỗ là bấm đúp. */
const BAM_DUP_MS = 600;
let vuaMo: { khoa: string; luc: number } | null = null;

/** Quên lần mở gần nhất (test). */
export function quenLanMo(): void {
  vuaMo = null;
}

/** `push` không đợi màn mới hiện ra: bấm đúp sẽ dựng hai bản của cùng một màn chồng nhau. */
function laBamDup(href: Href): boolean {
  const khoa = JSON.stringify(href);
  const luc = Date.now();
  const dup = vuaMo?.khoa === khoa && luc - vuaMo.luc < BAM_DUP_MS;
  if (!dup) vuaMo = { khoa, luc };
  return dup;
}

/**
 * Mở một màn từ bất kỳ đâu. Màn gốc của tab thì quay về bản đang có (đóng các màn con đè lên), vì `push` sẽ dựng thêm một bộ tab
 * nữa; màn khác thì đẩy lên, bấm đúp chỉ đẩy một lần.
 */
export function moMan(router: Pick<ImperativeRouter, 'push' | 'dismissTo'>, href: Href): void {
  if (typeof href === 'string' && MAN_TAB.has(href)) router.dismissTo(href);
  else if (!laBamDup(href)) router.push(href);
}
