import { useCallback, useRef, type ComponentRef } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import type { ScrollView } from '@/components/ui/scroll';

/** Khoảng chừa phía trên ô sau khi cuộn (px). */
const CHUA_TREN = 12;

/**
 * Cuộn form tới một ô (ô lỗi) hoặc một khối. Gắn `cuonRef` vào `ScrollView`, `ghiViTri(ten)` vào `onLayout` của từng khối
 * (con trực tiếp của `ScrollView`) và `ghiViTri(ten, khoi)` vào từng ô (con trực tiếp của khối).
 */
export function useCuonToiO() {
  const cuonRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const viTri = useRef<Record<string, { y: number; khoi?: string }>>({});

  const ghiViTri = useCallback(
    (ten: string, khoi?: string) => (e: LayoutChangeEvent) => {
      viTri.current[ten] = { y: e.nativeEvent.layout.y, khoi };
    },
    [],
  );

  const cuonToi = useCallback((ten: string, animated = true) => {
    const o = viTri.current[ten];
    if (!o) return;
    const yKhoi = o.khoi ? (viTri.current[o.khoi]?.y ?? 0) : 0;
    cuonRef.current?.scrollTo({ y: Math.max(0, yKhoi + o.y - CHUA_TREN), animated });
  }, []);

  return { cuonRef, ghiViTri, cuonToi };
}
