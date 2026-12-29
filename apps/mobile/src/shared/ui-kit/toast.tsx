import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/font-text';

/** Toast đơn giản: `show(message)` hiện thông báo ngắn rồi tự ẩn. Đặt `toast` vào cuối màn hình. */
export function useToast(durationMs = 2200): {
  toast: ReactElement | null;
  show(message: string): void;
} {
  const [message, setMessage] = useState<string | null>(null);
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
      timer.current = setTimeout(() => setMessage(null), durationMs);
    },
    [durationMs],
  );

  const toast = message ? (
    <View pointerEvents="none" className="absolute bottom-[120px] left-0 right-0 items-center">
      <View accessibilityRole="alert" className="rounded-full bg-black/60 px-[20px] py-[12px]">
        <Text className="text-[14px] font-medium text-white">{message}</Text>
      </View>
    </View>
  ) : null;
  return { toast, show };
}
