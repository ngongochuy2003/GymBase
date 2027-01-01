import { Ionicons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { Pressable } from 'react-native';
import { palette } from '@/shared/theme/palette';

const NEN = { thuong: 'bg-secondary', chinh: 'bg-primary', nguyHiem: 'bg-destructive' } as const;

/** Nút tròn của các màn gọi. Nút bật tắt đang tắt dùng `chinh` để nổi hơn. */
export function NutTron({
  icon,
  nhan,
  onPress,
  sacThai = 'thuong',
}: {
  icon: keyof typeof Ionicons.glyphMap;
  nhan: string;
  onPress: () => void;
  sacThai?: keyof typeof NEN;
}) {
  const mau = palette[useColorScheme().colorScheme === 'dark' ? 'dark' : 'light'];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={nhan}
      onPress={onPress}
      className={`h-16 w-16 items-center justify-center rounded-full ${NEN[sacThai]}`}
    >
      <Ionicons name={icon} size={26} color={sacThai === 'thuong' ? mau.text : mau.onPrimary} />
    </Pressable>
  );
}
