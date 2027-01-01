import { useCallback, useRef, type ComponentRef } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import type { ScrollView } from '@/components/ui/scroll';

/** Khoảng chừa phía trên ô lỗi sau khi cuộn (px). */
const CHUA_TREN = 12;

/**
 * Cuộn form tới một ô, dùng khi bấm gửi mà còn lỗi. Gắn `cuonRef` vào `ScrollView` và `ghiViTri(o)` vào `onLayout` của từng
 * ô; ô nằm trong một khối thì truyền thêm khối đó (khối cũng phải ghi vị trí của mình).
 */
export function useCuonToiLoi<TO extends string>() {
  const cuonRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const viTri = useRef<Partial<Record<TO, { y: number; khoi?: TO }>>>({});

  const ghiViTri = useCallback(
    (o: TO, khoi?: TO) => (e: LayoutChangeEvent) => {
      viTri.current[o] = { y: e.nativeEvent.layout.y, khoi };
    },
    [],
  );

  const cuonToi = useCallback((o: TO) => {
    const muc = viTri.current[o];
    if (!muc) return;
    const yKhoi = muc.khoi ? (viTri.current[muc.khoi]?.y ?? 0) : 0;
    cuonRef.current?.scrollTo({ y: Math.max(0, yKhoi + muc.y - CHUA_TREN), animated: true });
  }, []);

  return { cuonRef, ghiViTri, cuonToi };
}
