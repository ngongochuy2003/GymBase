import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { Keyboard, View } from 'react-native';
import { Text } from '@/components/ui/font-text';

/** Khoảng từ mép trên bàn phím tới câu báo (dp), đủ qua thanh công cụ nằm trên bàn phím. */
const TREN_BAN_PHIM = 72;

/**
 * Toast đơn giản: `show(message)` hiện thông báo ngắn rồi tự ẩn. Đặt `toast` vào cuối màn hình. `tranhBanPhim`: chỗ đặt trải tới
 * đáy màn (không tự co theo bàn phím) nên câu báo phải nhấc lên khi bàn phím đang mở.
 */
export function useToast(
  durationMs = 2200,
  { tranhBanPhim = false }: { tranhBanPhim?: boolean } = {},
): {
  toast: ReactElement | null;
  show(message: string): void;
} {
  const [message, setMessage] = useState<string | null>(null);
  const [caoBanPhim, setCaoBanPhim] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const show = useCallback(
    (next: string) => {
      if (timer.current) clearTimeout(timer.current);
      setMessage(next);
      if (tranhBanPhim) setCaoBanPhim(Keyboard.isVisible() ? (Keyboard.metrics()?.height ?? 0) : 0);
      timer.current = setTimeout(() => setMessage(null), durationMs);
    },
    [durationMs, tranhBanPhim],
  );

  const toast = message ? (
    <View
      pointerEvents="none"
      className="absolute bottom-[120px] left-0 right-0 items-center px-[16px]"
      style={caoBanPhim > 0 ? { bottom: caoBanPhim + TREN_BAN_PHIM } : undefined}
    >
      <View accessibilityRole="alert" className="rounded-full bg-black/90 px-[20px] py-[12px]">
        <Text className="text-[14px] font-medium text-white">{message}</Text>
      </View>
    </View>
  ) : null;
  return { toast, show };
}
