import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Text } from '@/components/ui/text';

type NoiDungThongBao = { noiDung: string; hoanTac?: () => void };

/** Thông báo ngắn ở đáy màn, tự ẩn sau `msToiDa`; có thể kèm nút Hoàn tác. */
export function useThongBaoNgan(msToiDa = 6000) {
  const [tb, setTb] = useState<NoiDungThongBao | null>(null);
  const hen = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (hen.current && clearTimeout(hen.current)), []);
  const an = useCallback(() => {
    if (hen.current) clearTimeout(hen.current);
    setTb(null);
  }, []);
  const hien = useCallback(
    (noiDung: string, hoanTac?: () => void) => {
      if (hen.current) clearTimeout(hen.current);
      setTb({ noiDung, hoanTac });
      hen.current = setTimeout(() => setTb(null), msToiDa);
    },
    [msToiDa],
  );
  const thanh = tb ? (
    <Animated.View
      entering={FadeInDown.duration(200)}
      className="absolute inset-x-4 bottom-8 flex-row items-center justify-between gap-3 rounded-xl bg-foreground px-4 py-3"
    >
      <Text accessibilityRole="alert" className="flex-1 text-sm text-background">
        {tb.noiDung}
      </Text>
      {tb.hoanTac ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Hoàn tác"
          hitSlop={8}
          onPress={() => {
            const lam = tb.hoanTac;
            an();
            lam?.();
          }}
        >
          <Text className="text-sm font-bold text-background">Hoàn tác</Text>
        </Pressable>
      ) : null}
    </Animated.View>
  ) : null;
  return { thanh, hien };
}
