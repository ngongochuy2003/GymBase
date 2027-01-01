import { Animated, PanResponder, type GestureResponderEvent } from 'react-native';

export const PHONG_TOI_DA = 4;
const PHONG_CHAM_DUP = 2.5;
export const CHAM_DUP_MS = 300;
/** Di ngón ít hơn chừng này (px) thì coi là chạm, không phải kéo. */
const LECH_CHAM_PX = 8;

const kep = (so: number, thap: number, cao: number) => Math.min(cao, Math.max(thap, so));

function khoangCachHaiNgon(e: GestureResponderEvent): number {
  const [a, b] = e.nativeEvent.touches;
  return a && b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : 0;
}

/**
 * Chụm để phóng, kéo để xem phần khác, chạm đúp để phóng hoặc về cỡ gốc. Mỗi lần mở ảnh tạo một bộ mới.
 * `nhuongMotNgon`: ảnh ở cỡ gốc thì để chạm và vuốt một ngón cho khung chứa (ẩn hiện thông tin, chuyển ảnh).
 * `khiDoiTiLe` nhận cỡ mới sau mỗi lần phóng, thu xong.
 */
export function taoCuChiAnh({
  nhuongMotNgon = false,
  khiDoiTiLe,
}: { nhuongMotNgon?: boolean; khiDoiTiLe?: (tiLe: number) => void } = {}) {
  const tiLe = new Animated.Value(1);
  const ngang = new Animated.Value(0);
  const doc = new Animated.Value(0);
  const khung = { rong: 0, cao: 0 };
  let dang = { tiLe: 1, x: 0, y: 0 };
  let luc = { ...dang, dx: 0, dy: 0, khoangCach: 0 };
  let chamTruoc = 0;
  let daChum = false;

  /** Kéo không quá mép ảnh. */
  const dat = (k: number, x: number, y: number) => {
    const moi = kep(k, 1, PHONG_TOI_DA);
    const duX = ((moi - 1) * khung.rong) / 2;
    const duY = ((moi - 1) * khung.cao) / 2;
    dang = { tiLe: moi, x: kep(x, -duX, duX), y: kep(y, -duY, duY) };
    tiLe.setValue(dang.tiLe);
    ngang.setValue(dang.x);
    doc.setValue(dang.y);
  };

  const doiCo = (k: number, x: number, y: number) => {
    dat(k, x, y);
    khiDoiTiLe?.(dang.tiLe);
  };
  const doiNhanh = () => doiCo(dang.tiLe > 1 ? 1 : PHONG_CHAM_DUP, 0, 0);

  const haiNgon = (e: GestureResponderEvent) => e.nativeEvent.touches.length > 1;

  const pan = PanResponder.create({
    onStartShouldSetPanResponder: () => !nhuongMotNgon,
    onMoveShouldSetPanResponder: () => !nhuongMotNgon,
    onStartShouldSetPanResponderCapture: (e) => nhuongMotNgon && haiNgon(e),
    onMoveShouldSetPanResponderCapture: (e, g) =>
      nhuongMotNgon && (haiNgon(e) || (dang.tiLe > 1 && Math.hypot(g.dx, g.dy) > LECH_CHAM_PX)),
    // Khung Modal của React Native xin giành cử chỉ khi ngón thứ hai chạm xuống; nhường thì không chụm được.
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => {
      luc = { ...dang, dx: 0, dy: 0, khoangCach: 0 };
      daChum = false;
    },
    onPanResponderMove: (e, g) => {
      const khoangCach = khoangCachHaiNgon(e);
      // Đổi số ngón giữa chừng thì lấy lại mốc, để ảnh không nhảy.
      if (khoangCach > 0 !== luc.khoangCach > 0) luc = { ...dang, dx: g.dx, dy: g.dy, khoangCach };
      if (khoangCach > 0) daChum = true;
      const k = khoangCach > 0 ? (luc.tiLe * khoangCach) / luc.khoangCach : luc.tiLe;
      dat(k, luc.x + g.dx - luc.dx, luc.y + g.dy - luc.dy);
    },
    onPanResponderRelease: (_e, g) => {
      if (daChum) khiDoiTiLe?.(dang.tiLe);
      if (daChum || nhuongMotNgon || Math.hypot(g.dx, g.dy) > LECH_CHAM_PX) return;
      const bayGio = Date.now();
      if (bayGio - chamTruoc < CHAM_DUP_MS) {
        doiNhanh();
        chamTruoc = 0;
      } else {
        chamTruoc = bayGio;
      }
    },
  });

  return {
    bamGiu: pan.panHandlers,
    kieu: { transform: [{ translateX: ngang }, { translateY: doc }, { scale: tiLe }] },
    datKhung: (rong: number, cao: number) => Object.assign(khung, { rong, cao }),
    /** Phóng thêm hoặc thu bớt một nấc bằng nút. */
    doiNac: (them: number) => doiCo(dang.tiLe + them, dang.x, dang.y),
    /** Đang phóng thì về cỡ gốc, đang ở cỡ gốc thì phóng. */
    doiNhanh,
    veGoc: () => doiCo(1, 0, 0),
    layTiLe: () => dang.tiLe,
  };
}
