import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { Text } from '@/components/ui/text';
import { Icon } from '@/shared/icons';
import { palette } from '@/shared/theme/palette';

/** Thanh đầu màn của PT-02 và PT-06; `phai` là hành động ở góc phải. */
export function DauMan({
  tieuDe,
  phai,
  onQuayLai,
}: {
  tieuDe: string;
  phai?: ReactNode;
  /** Không truyền thì quay lại màn trước ngay. */
  onQuayLai?(): void;
}) {
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const colors = palette[colorScheme === 'dark' ? 'dark' : 'light'];
  return (
    <View className="flex-row items-center gap-3 px-4 py-3">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Quay lại"
        hitSlop={8}
        onPress={onQuayLai ?? (() => router.back())}
      >
        <Icon name="back" size={28} color={colors.text} />
      </Pressable>
      <Text accessibilityRole="header" className="flex-1 text-2xl font-bold text-foreground">
        {tieuDe}
      </Text>
      {phai}
    </View>
  );
}
