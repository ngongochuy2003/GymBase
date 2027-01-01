import type { GestureResponderEvent } from 'react-native';
import { taoCuChiAnh } from '@/shared/ui-kit/cu-chi-anh';

type Ngon = { x: number; y: number };

/** Sự kiện chạm như React Native gửi: vị trí từng ngón và lịch sử chạm mà PanResponder dùng. */
function suKien(cac: Ngon[], truoc: Ngon[], luc: number): GestureResponderEvent {
  const touches = cac.map(({ x, y }, i) => ({ identifier: `${i}`, pageX: x, pageY: y }));
  return {
    nativeEvent: { touches, changedTouches: touches, timestamp: luc },
    touchHistory: {
      numberActiveTouches: cac.length,
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: luc,
      touchBank: cac.map(({ x, y }, i) => ({
        touchActive: true,
        startPageX: x,
        startPageY: y,
        startTimeStamp: 0,
        currentPageX: x,
        currentPageY: y,
        currentTimeStamp: luc,
        previousPageX: truoc[i]?.x ?? x,
        previousPageY: truoc[i]?.y ?? y,
        previousTimeStamp: luc - 16,
      })),
    },
  } as unknown as GestureResponderEvent;
}

function chum(cuChi: ReturnType<typeof taoCuChiAnh>, tu: number, den: number) {
  const hai = (cach: number): Ngon[] => [
    { x: 200 - cach / 2, y: 300 },
    { x: 200 + cach / 2, y: 300 },
  ];
  const { onResponderGrant, onResponderStart, onResponderMove, onResponderRelease } = cuChi.bamGiu;
  onResponderGrant?.(suKien([{ x: 200 - tu / 2, y: 300 }], [], 1));
  onResponderStart?.(suKien(hai(tu), [], 2));
  let truoc = hai(tu);
  for (let i = 0; i <= 5; i++) {
    const nay = hai(tu + ((den - tu) * i) / 5);
    onResponderMove?.(suKien(nay, truoc, 20 + i * 16));
    truoc = nay;
  }
  onResponderRelease?.(suKien([], [], 200));
}

test('chụm hai ngón: tách ra thì phóng theo khoảng cách, chụm lại thì thu về cỡ gốc', () => {
  const cuChi = taoCuChiAnh();
  cuChi.datKhung(400, 800);
  chum(cuChi, 100, 200);
  expect(cuChi.layTiLe()).toBeCloseTo(2);
  chum(cuChi, 200, 50);
  expect(cuChi.layTiLe()).toBe(1);
});

test('ngón thứ hai chạm xuống thì không nhường cử chỉ cho khung Modal bên ngoài', () => {
  const { onResponderTerminationRequest } = taoCuChiAnh().bamGiu;
  expect(onResponderTerminationRequest?.(suKien([{ x: 1, y: 1 }], [], 1))).toBe(false);
});
