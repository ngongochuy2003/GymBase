import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { Icon } from '@/shared/icons';
import { useTheme } from '@/shared/theme/theme';

/**
 * Thanh chọn một trong vài mục, chia đều chiều ngang: viên thuốc nền trượt trái phải theo mục đang chọn. Dùng cho thanh
 * Lộ trình của tôi / Lộ trình tôi quản lý và Tháng / Tuần của Lịch tập.
 */
export function ThanhPhanDoan<T extends string>({
  cac,
  chon,
  onChon,
}: {
  cac: readonly { gia: T; nhan: string; icon?: string }[];
  chon: T;
  onChon(gia: T): void;
}) {
  const { colors } = useTheme();
  // Viên thuốc rộng bằng một phần chia đều của vùng trong (đã trừ padding p-1 hai bên).
  const [rongVung, setRongVung] = useState(0);
  const rongVien = Math.max(0, (rongVung - 8) / cac.length);
  const viTri = useSharedValue(0);
  useEffect(() => {
    viTri.value = withTiming(cac.findIndex((m) => m.gia === chon) * rongVien, {
      duration: 250,
      easing: Easing.out(Easing.cubic),
    });
  }, [cac, chon, rongVien, viTri]);
  const kieuVien = useAnimatedStyle(() => ({
    width: rongVien,
    transform: [{ translateX: viTri.value }],
  }));
  return (
    <View
      accessibilityRole="tablist"
      onLayout={(e) => setRongVung(e.nativeEvent.layout.width)}
      className="flex-row rounded-full border border-border bg-card p-1"
    >
      <Animated.View
        pointerEvents="none"
        style={kieuVien}
        className="absolute bottom-1 left-1 top-1 rounded-full bg-primary"
      />
      {cac.map((muc) => {
        const dangChon = muc.gia === chon;
        return (
          <Pressable
            key={muc.gia}
            accessibilityRole="tab"
            accessibilityState={{ selected: dangChon }}
            onPress={() => onChon(muc.gia)}
            className="flex-1 flex-row items-center justify-center gap-2 rounded-full px-2 py-2"
          >
            {muc.icon ? <Icon name={muc.icon} size={20} color={dangChon ? colors.onPrimary : colors.text} /> : null}
            <Text
              className={cn(
                'shrink text-center text-sm font-medium',
                dangChon ? 'text-primary-foreground' : 'text-foreground',
              )}
            >
              {muc.nhan}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
